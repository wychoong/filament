<?php

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Inertia\Http\ParseMultipartBody;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\BrowserPointer;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create(['name' => 'Ada Lovelace']));
});

/**
 * The first component of the page's content whose type, or state path when it starts with `data.`, is given.
 *
 * @param  array<string, mixed> | null  $page
 * @return array<string, mixed>
 */
function findSmallFieldsPageComponent(string $type, ?array $page = null): array
{
    $page ??= test()->get('/react/small-fields')->assertOk()->viewData('page')['props'];

    $find = function (array $schema) use (&$find, $type): ?array {
        foreach ($schema['components'] ?? [] as $component) {
            if (($component[str_starts_with($type, 'data.') ? 'statePath' : 'type'] ?? null) === $type) {
                return $component;
            }

            foreach ($component['schemas'] ?? [] as $childSchema) {
                if ($found = $find($childSchema)) {
                    return $found;
                }
            }
        }

        return null;
    };

    return $find($page['page']['content']) ?? throw new Exception("No [{$type}] component was sent.");
}

it('serialises the one-time code input, the polymorphic select, reorderable badges and the avatar upload', function (): void {
    $page = test()->get('/react/small-fields')->assertOk()->viewData('page')['props'];

    $code = findSmallFieldsPageComponent('filament-forms::components.one-time-code-input', $page);

    expect($code['statePath'])->toBe('data.code')
        ->and($code['props'])->toMatchArray([
            'length' => 4,
            'shouldSubmitOnCompletion' => true,
            'containerAttributes' => ['class' => 'fi-one-time-code-input-ctn', 'style' => null],
        ]);

    $morphToSelect = findSmallFieldsPageComponent('filament-schemas::components.fieldset', $page);
    $typeSelect = $morphToSelect['schemas']['default']['components'][0];

    expect($morphToSelect['props'])->toMatchArray(['label' => 'Shown on', 'isContained' => true])
        ->and($typeSelect['statePath'])->toBe('data.imageable_type')
        ->and($typeSelect['props']['isLive'])->toBeTrue()
        ->and(array_column($typeSelect['props']['options'], 'label'))->toBe(['Post', 'User']);

    // The key select is hidden until a type is chosen.
    expect(collect($morphToSelect['schemas']['default']['components'])->pluck('statePath')->all())->toBe(['data.imageable_type']);

    expect(findSmallFieldsPageComponent('data.languages', $page)['props']['isReorderable'])->toBeTrue()
        ->and(findSmallFieldsPageComponent('data.avatar', $page)['props']['isAvatar'])->toBeTrue();
});

it('loads the key options of the type chosen in the polymorphic select through a schema refresh', function (): void {
    Post::factory()->create(['title' => 'Release notes']);

    $this->post('/react/small-fields', [
        '_updated' => 'data.imageable_type',
        '_old' => null,
        '_state' => ['data' => ['imageable_type' => Post::class, 'imageable_id' => null, 'languages' => ['en']]],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(function (AssertableInertia $page): void {
            $keySelect = collect(findSmallFieldsPageComponent('filament-schemas::components.fieldset', $page->toArray()['props'])['schemas']['default']['components'])
                ->firstWhere('statePath', 'data.imageable_id');

            expect($keySelect)->not->toBeNull()
                ->and($keySelect['props']['label'])->toBe('Post')
                ->and(array_column($keySelect['props']['options'], 'label'))->toBe(['Release notes']);
        });
});

it('saves a one-time code, a polymorphic relation and the order of reordered badges', function (): void {
    $post = Post::factory()->create();

    $this->post('/react/small-fields', [
        '_method_name' => 'save',
        '_state' => ['data' => [
            'code' => '0427',
            'imageable_type' => Post::class,
            'imageable_id' => $post->getKey(),
            'languages' => ['ja', 'en', 'fr'],
        ]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', [])
            ->where('filament.notifications.0.body.html', fn (string $body): bool => str_contains($body = html_entity_decode($body), '"code":"0427"')
                && str_contains($body, '"languages":["ja","en","fr"]')
                && str_contains($body, '"imageable_id":' . $post->getKey()))
            ->etc());
});

it('validates the one-time code on the server', function (): void {
    $this->post('/react/small-fields', [
        '_method_name' => 'save',
        '_state' => ['data' => ['code' => '12a', 'languages' => ['en']]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => filled($errors['data.code'] ?? null))
            ->etc());
});

it('enters a one-time code that submits the form, picks a polymorphic record and reorders badges in the browser', function (): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['title' => 'Release notes']);

    Storage::fake('public');
    Storage::fake('local');
    app(Kernel::class)->prependMiddleware(ParseMultipartBody::class);

    $page = visit('/react/small-fields')
        ->assertPresent('.fi-one-time-code-input-ctn > .fi-one-time-code-input-digit:nth-child(4)')
        ->assertPresent('.fi-fo-file-upload-avatar .fi-fo-file-upload-dropzone')
        ->assertScript('getComputedStyle(document.querySelector(".fi-fo-file-upload-avatar .fi-fo-file-upload-dropzone")).aspectRatio', '1 / 1');

    // Both selects of a polymorphic select are native unless `native(false)` or `searchable()`.
    $page->select('[id="form.imageable_type"]', Post::class)
        ->assertPresent('[id="form.imageable_id"]')
        ->select('[id="form.imageable_id"]', '1')
        ->assertValue('[id="form.imageable_id"]', '1');

    $page->assertPresent('.fi-select-input-value-badges-ctn [data-value][aria-roledescription]');

    BrowserPointer::drag(
        $page,
        '.fi-select-input-value-badges-ctn [data-value="ja"] .fi-badge-label',
        '.fi-select-input-value-badges-ctn [data-value="en"] .fi-badge-label',
    );

    $page->assertScript('Array.from(document.querySelectorAll(".fi-select-input-value-badges-ctn [data-value]")).map((badge) => badge.dataset.value).join(",")', 'ja,en,fr');

    // Once an image is chosen, the avatar's round panel shows it in place of the dropzone.
    $png = base64_encode(UploadedFile::fake()->image('me.png', 40, 40)->getContent());

    $page->script(<<<JS
        (() => {
            const input = document.querySelector('[id="form.avatar"] input[type="file"]')
            const transfer = new DataTransfer()
            transfer.items.add(new File([Uint8Array.from(atob('{$png}'), (character) => character.charCodeAt(0))], 'me.png', { type: 'image/png' }))
            input.files = transfer.files
            input.dispatchEvent(new Event('change', { bubbles: true }))
        })()
        JS);

    $page->assertPresent('.fi-fo-file-upload-avatar .fi-fo-file-upload-item img')
        ->assertMissing('.fi-fo-file-upload-avatar .fi-fo-file-upload-dropzone')
        ->assertScript('getComputedStyle(document.querySelector(".fi-fo-file-upload-avatar .fi-fo-file-upload-item")).aspectRatio', '1 / 1');

    $page->click('.fi-one-time-code-input-ctn')
        ->keys('.fi-one-time-code-input-ctn input', ['0', '4', '2', '7'])
        ->assertSee('Saved')
        ->assertSee('"code":"0427"')
        ->assertSee('"languages":["ja","en","fr"]')
        ->assertSee('"imageable_id":1')
        ->assertSee('"avatar":"')
        ->screenshot(filename: 'inertia-small-fields')
        ->assertNoJavaScriptErrors();
})->group('browser');

it('enters a one-time code that submits the form, with the polymorphic select, in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['title' => 'Release notes']);

    Storage::fake('public');
    Storage::fake('local');

    // The Vue front end renders a placeholder for a component it does not have yet, instead of the server refusing.
    ComponentRegistry::checkViews(false);
    $this->beforeApplicationDestroyed(fn () => ComponentRegistry::checkViews(null));

    // The badge reordering and the avatar upload are walked by the test above (React only until the Vue front end
    // has them), so console errors are not asserted here: the Vue placeholder logs one for the upload.
    $page = visit("/{$panel}/small-fields")
        ->assertPresent('.fi-one-time-code-input-ctn > .fi-one-time-code-input-digit:nth-child(4)');

    $page->select('[id="form.imageable_type"]', Post::class)
        ->assertPresent('[id="form.imageable_id"]')
        ->select('[id="form.imageable_id"]', '1');

    $page->click('.fi-one-time-code-input-ctn')
        ->keys('.fi-one-time-code-input-ctn input', ['0', '4', '2', '7'])
        ->assertSee('Saved')
        ->assertSee('"code":"0427"')
        ->assertSee('"imageable_id":1');
})->with(['react', 'vue'])->group('browser');

it('reorders a multiple select\'s badges by dragging them in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    // The page's avatar upload is not in the Vue front end yet.
    ComponentRegistry::checkViews(false);
    $this->beforeApplicationDestroyed(fn () => ComponentRegistry::checkViews(null));

    $badges = '.fi-select-input-value-badges-ctn [data-value]';

    $page = visit("/{$panel}/small-fields")
        ->assertPresent("{$badges}[aria-roledescription]");

    BrowserPointer::drag(
        $page,
        '.fi-select-input-value-badges-ctn [data-value="ja"] .fi-badge-label',
        '.fi-select-input-value-badges-ctn [data-value="en"] .fi-badge-label',
    );

    $page->assertScript("Array.from(document.querySelectorAll('{$badges}')).map((badge) => badge.dataset.value).join(',')", 'ja,en,fr');
})->with(['react', 'vue'])->group('browser');
