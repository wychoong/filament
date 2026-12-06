<?php

namespace Filament\Tests\Forms\Components;

use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Forms\Components\UpstreamSignatureFileUpload;
use Filament\Tests\Fixtures\Livewire\Livewire;
use Filament\Tests\TestCase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

use function Filament\Tests\livewire;

uses(TestCase::class);

beforeEach(function (): void {
    Storage::fake('public');

    UpstreamSignatureFileUpload::$calls = [];
});

it('saves through a subclass that overrides the upload methods with Livewire’s `TemporaryUploadedFile`', function (): void {
    livewire(TestComponentWithUpstreamSignatureFileUpload::class)
        ->fillForm([
            'photo' => UploadedFile::fake()->image('photo.png'),
        ])
        ->call('save')
        ->assertHasNoErrors();

    Storage::disk('public')->assertExists('photos/upstream-photo.png');

    expect(TestComponentWithUpstreamSignatureFileUpload::$savedState['photo'] ?? null)->toBe('photos/upstream-photo.png')
        ->and(UpstreamSignatureFileUpload::$calls)->toBe([
            'saveUploadedFile:photo.png',
            'getUploadedFileNameForStorage:photo.png',
        ]);
});

it('removes a file through the subclass’s override', function (): void {
    $component = livewire(TestComponentWithUpstreamSignatureFileUpload::class)
        ->fillForm([
            'photo' => UploadedFile::fake()->image('photo.png'),
        ]);

    $fileKey = array_key_first($component->get('data.photo'));

    $component
        ->call('callSchemaComponentMethod', 'form.photo', 'deleteUploadedFile', ['fileKey' => $fileKey])
        ->assertSet('data.photo', []);

    expect(UpstreamSignatureFileUpload::$calls)->toBe(["removeUploadedFile:{$fileKey}"]);
});

class TestComponentWithUpstreamSignatureFileUpload extends Livewire
{
    /**
     * @var array<string, mixed>
     */
    public static array $savedState = [];

    public function form(Schema $form): Schema
    {
        return $form
            ->components([
                UpstreamSignatureFileUpload::make('photo')
                    ->disk('public')
                    ->directory('photos')
                    ->image(),
            ])
            ->statePath('data');
    }

    public function save(): void
    {
        static::$savedState = $this->form->getState();
    }
}
