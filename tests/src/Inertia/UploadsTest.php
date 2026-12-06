<?php

use Filament\Forms\Components\FileUpload;
use Filament\Inertia\Forms\Components\FileUpload as InertiaFileUpload;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Inertia\Uploads\TemporaryUploads;
use Filament\Tests\Fixtures\Inertia\Http\ParseMultipartBody;
use Filament\Tests\Fixtures\Inertia\Livewire\LivewireUploadForm;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use Livewire\Livewire;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    Storage::fake('public');
    Storage::fake('local');
    Storage::disk('public')->put('docs/existing.txt', 'Existing');

    $this->actingAs(User::factory()->create());
});

/**
 * @return array<string, mixed>
 */
function findUploadsPageField(string $statePath): array
{
    $page = test()->get('/react/uploads')->assertOk()->viewData('page')['props']['page'];

    $find = function (array $schema) use (&$find, $statePath): ?array {
        foreach ($schema['components'] ?? [] as $component) {
            if (($component['statePath'] ?? null) === $statePath) {
                return $component;
            }

            foreach (($component['schemas'] ?? []) ?: [] as $childSchema) {
                if ($found = $find($childSchema)) {
                    return $found;
                }
            }
        }

        return null;
    };

    return $find($page['content']);
}

function uploadToUploadsPage(string $componentKey, UploadedFile $file, array $state = []): TestResponse
{
    return test()->post('/react/uploads', [
        '_component' => $componentKey,
        '_state' => json_encode(['data' => $state]),
        'file' => $file,
    ], [PageController::ENDPOINT_HEADER => 'upload', 'Accept' => 'application/json']);
}

it('serialises the upload interface and the stored files with their URLs', function (): void {
    $avatar = findUploadsPageField('data.avatar');
    $documents = findUploadsPageField('data.documents');

    expect($avatar['type'])->toBe('filament-forms::components.file-upload')
        ->and($avatar['props'])->toMatchArray(['isFilePond' => false, 'maxSize' => 512, 'files' => []])
        ->and($documents['props']['isFilePond'])->toBeTrue()
        ->and($documents['props']['filePond']['acceptedFileTypes'])->toBe(['text/plain', 'application/pdf'])
        ->and($documents['props']['files'][0])->toMatchArray(['value' => 'docs/existing.txt', 'name' => 'existing.txt', 'isTemporary' => false])
        ->and($documents['props']['files'][0]['url'])->toContain('docs/existing.txt');
});

it('stores a valid upload temporarily and answers an opaque reference', function (): void {
    $response = uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('me.png', 20, 20))
        ->assertOk()
        ->assertJsonPath('name', 'me.png');

    $reference = $response->json('reference');

    expect($reference)->toStartWith(TemporaryUploads::REFERENCE_PREFIX)
        ->and($reference)->not->toContain('filament-inertia-tmp')
        ->and(Storage::disk('local')->files(TemporaryUploads::DIRECTORY))->toHaveCount(1);
});

it('validates an upload with the field’s own rules, resolved on the server', function (): void {
    uploadToUploadsPage('form.avatar', UploadedFile::fake()->create('notes.txt', 1, 'text/plain'))
        ->assertUnprocessable()
        ->assertJsonStructure(['errors' => ['data.avatar']]);

    uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('big.png')->size(2048))
        ->assertUnprocessable();

    uploadToUploadsPage('form.documents', UploadedFile::fake()->image('photo.png'))
        ->assertUnprocessable();

    expect(Storage::disk('local')->files(TemporaryUploads::DIRECTORY))->toBeEmpty();
});

it('refuses uploads to unknown, disabled or non-upload fields, without a file, and from guests', function (): void {
    uploadToUploadsPage('form.missing', UploadedFile::fake()->image('me.png'))->assertNotFound();
    uploadToUploadsPage('form.locked', UploadedFile::fake()->image('me.png'))->assertForbidden();

    test()->post('/react/uploads', ['_component' => 'form.avatar'], [PageController::ENDPOINT_HEADER => 'upload', 'Accept' => 'application/json'])
        ->assertStatus(400);

    auth()->logout();

    uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('me.png'))->assertUnauthorized();
});

it('moves uploaded files to the field’s disk and directory when the form is saved', function (): void {
    $avatar = uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('me.png', 20, 20))->json('reference');
    $document = uploadToUploadsPage('form.documents', UploadedFile::fake()->createWithContent('report.txt', 'Quarterly report'))->json('reference');

    $response = $this->post('/react/uploads', [
        '_method_name' => 'save',
        '_state' => ['data' => [
            'avatar' => ['a' => $avatar],
            'documents' => ['b' => 'docs/existing.txt', 'c' => $document],
        ]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', [])
            ->where('filament.notifications.0.title.html', 'Saved uploads')
            ->etc());

    $body = $response->viewData('page')['props']['filament']['notifications'][0]['body'];
    $saved = json_decode(html_entity_decode(is_array($body) ? $body['html'] : $body), associative: true);

    expect($saved['avatar'])->toStartWith('avatars/')
        ->and($saved['documents'][0])->toBe('docs/existing.txt')
        ->and($saved['documents'][1])->toStartWith('docs/');

    Storage::disk('public')->assertExists([$saved['avatar'], $saved['documents'][1]]);

    expect(Storage::disk('local')->files(TemporaryUploads::DIRECTORY))->toBeEmpty();
});

it('never accepts a forged reference or another user’s upload as a file', function (): void {
    $reference = uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('me.png', 20, 20))->json('reference');

    $this->post('/react/uploads', [
        '_method_name' => 'save',
        '_state' => ['data' => ['avatar' => ['a' => TemporaryUploads::REFERENCE_PREFIX . 'forged']]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => filled($errors['data.avatar'] ?? null))
            ->etc());

    $this->actingAs(User::factory()->create());

    $this->post('/react/uploads', [
        '_method_name' => 'save',
        '_state' => ['data' => ['avatar' => ['a' => $reference]]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => filled($errors['data.avatar'] ?? null))
            ->etc());

    expect(Storage::disk('public')->allFiles('avatars'))->toBeEmpty();
});

it('sends a temporary upload back to the browser as its reference', function (): void {
    $reference = uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('me.png', 20, 20))->json('reference');

    $image = uploadToUploadsPage('form.avatar', UploadedFile::fake()->image('other.png', 20, 20))->json('reference');

    // `documents` holds an image, which it does not accept, so the form comes back with the uploads still in its state.
    $response = $this->post('/react/uploads', [
        '_method_name' => 'save',
        '_state' => ['data' => ['avatar' => ['a' => $reference], 'documents' => ['x' => $image]]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])->assertOk();

    expect($response->viewData('page')['props']['page']['state']['data']['avatar'])->toBe(['a' => $reference]);
});

it('offers `filepond()` only on the Inertia driver’s field', function (): void {
    expect(method_exists(FileUpload::class, 'filepond'))->toBeFalse()
        ->and(method_exists(InertiaFileUpload::class, 'filepond'))->toBeTrue()
        ->and(InertiaFileUpload::make('file')->filepond()->isFilePond())->toBeTrue()
        ->and(FileUpload::make('file')->isFilePond())->toBeFalse();

    expect(fn () => FileUpload::make('file')->filepond())->toThrow(BadMethodCallException::class);
});

it('refuses the Inertia driver’s field in a Livewire component', function (): void {
    Livewire::test(LivewireUploadForm::class);
})->throws(Exception::class, 'only the Inertia driver');

it('uploads a file in each interface in the browser and saves them', function (string $panel): void {
    Artisan::call('filament:assets');

    app(Kernel::class)->prependMiddleware(ParseMultipartBody::class);

    // Playwright's server cannot read local files, so the files are made in the page and given to the inputs.
    $giveFile = fn (string $selector, string $name, string $type, string $base64): string => <<<JS
        (() => {
            const input = document.querySelector('{$selector}')
            const bytes = Uint8Array.from(atob('{$base64}'), (character) => character.charCodeAt(0))
            const transfer = new DataTransfer()
            transfer.items.add(new File([bytes], '{$name}', { type: '{$type}' }))
            input.files = transfer.files
            input.dispatchEvent(new Event('change', { bubbles: true }))
        })()
        JS;

    $png = base64_encode(UploadedFile::fake()->image('avatar.png', 40, 40)->getContent());

    $page = visit("/{$panel}/uploads")->assertSee('Uploads');

    $page->script($giveFile('[id="form.avatar"] input[type="file"]', 'avatar.png', 'image/png', $png));

    $page->assertSee('avatar.png')
        ->assertPresent('[id="form.avatar"] .fi-fo-file-upload-item img');

    $page->script($giveFile('[id="form.documents"] input[type="file"]', 'notes.txt', 'text/plain', base64_encode('Meeting notes')));

    $page->assertSee('notes.txt')
        ->wait(1)
        ->screenshot(filename: $panel === 'react' ? 'inertia-uploads' : 'inertia-vue-uploads', fullPage: true)
        ->click('Save')
        ->assertSee('Saved uploads');

    expect(Storage::disk('public')->allFiles('avatars'))->toHaveCount(1)
        ->and(Storage::disk('public')->allFiles('docs'))->toHaveCount(2);
})->with(['react', 'vue'])->group('browser');

it('sends the image editor\'s configuration, parallel upload limit and locale', function (): void {
    $photo = findUploadsPageField('data.photo');

    expect($photo['props']['imageEditor']['isExplicitlyEnabled'])->toBeTrue()
        ->and($photo['props']['imageEditor']['automaticallyOpenForAspectRatio'])->toBeNull()
        ->and($photo['props']['imageEditor']['fields'])->toHaveCount(5)
        ->and(collect($photo['props']['imageEditor']['actions'])->flatten(1)->pluck('handler')->all())->toContain('editor.rotate(90)', 'editor.zoom(0.1)')
        ->and(collect($photo['props']['imageEditor']['actions'])->flatten(1)->pluck('icon')->filter()->count())->toBeGreaterThan(5)
        ->and($photo['props']['imageEditorAspectRatios'])->toHaveKeys(['1:1', '16:9'])
        ->and($photo['props']['locale'])->toBe('en')
        ->and(findUploadsPageField('data.avatar')['props']['imageEditor'])->toBeNull()
        ->and(findUploadsPageField('data.cover')['props']['hasCircleCropper'])->toBeTrue();
});

it('edits an image in both interfaces in the browser and saves the edited files', function (string $panel): void {
    Artisan::call('filament:assets');

    app(Kernel::class)->prependMiddleware(ParseMultipartBody::class);

    $giveFile = fn (string $selector, string $name, string $type, string $base64): string => <<<JS
        (() => {
            const input = document.querySelector('{$selector}')
            const bytes = Uint8Array.from(atob('{$base64}'), (character) => character.charCodeAt(0))
            const transfer = new DataTransfer()
            transfer.items.add(new File([bytes], '{$name}', { type: '{$type}' }))
            input.files = transfer.files
            input.dispatchEvent(new Event('change', { bubbles: true }))
        })()
        JS;

    $png = base64_encode(UploadedFile::fake()->image('photo.png', 120, 80)->getContent());

    $page = visit("/{$panel}/uploads")->assertSee('Uploads');

    $page->script($giveFile('[id="form.avatar"] input[type="file"]', 'avatar.png', 'image/png', base64_encode(UploadedFile::fake()->image('avatar.png', 40, 40)->getContent())));
    $page->script($giveFile('[id="form.photo"] input[type="file"]', 'photo.png', 'image/png', $png));

    $page->assertSee('photo.png')
        ->click('[id="form.photo"] .fi-fo-file-upload-item-actions button[aria-label^="Image editor"]')
        ->assertPresent('.fi-fo-file-upload-editor .fi-fo-file-upload-editor-cropper-selection')
        ->click('.fi-fo-file-upload-editor button:has-text("1:1")')
        ->screenshot(filename: $panel === 'react' ? 'inertia-uploads-editor' : 'inertia-vue-uploads-editor')
        ->click('.fi-fo-file-upload-editor-control-panel-footer button:has-text("Save")')
        ->assertNotPresent('.fi-fo-file-upload-editor')
        ->assertSee('photo-v1.png');

    $page->script($giveFile('[id="form.cover"] input[type="file"]', 'cover.png', 'image/png', $png));

    $page->assertPresent('[id="form.cover"] .filepond--action-edit-item')
        ->wait(1)
        ->click('[id="form.cover"] .filepond--action-edit-item')
        ->assertPresent('.fi-fo-file-upload-editor.fi-fo-file-upload-editor-circle-cropper .cropper-container')
        ->screenshot(filename: $panel === 'react' ? 'inertia-uploads-editor-filepond' : 'inertia-vue-uploads-editor-filepond')
        ->click('.fi-fo-file-upload-editor-control-panel-footer button:has-text("Save")')
        ->assertNotPresent('.fi-fo-file-upload-editor')
        ->assertSee('cover-v1.png')
        ->assertPresent('[id="form.cover"] .filepond--item[data-filepond-item-state="processing-complete"]')
        ->click('Save')
        ->assertSee('Saved uploads');

    expect(Storage::disk('public')->allFiles('photos'))->toHaveCount(1)
        ->and(Storage::disk('public')->allFiles('photos')[0])->toEndWith('.png')
        ->and(Storage::disk('public')->allFiles('covers'))->toHaveCount(1);

    [$width, $height] = getimagesizefromstring(Storage::disk('public')->get(Storage::disk('public')->allFiles('photos')[0]));

    expect($width)->toBe($height);
})->with(['react', 'vue'])->group('browser');
