<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Inertia\Forms\Components\FileUpload as InertiaFileUpload;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;

/**
 * File uploads in a `react()` panel: the default interface and FilePond (`filepond()`).
 */
class UploadsPage extends Page
{
    protected static ?string $slug = 'uploads';

    protected static ?string $title = 'Uploads';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'documents' => ['docs/existing.txt'],
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                FileUpload::make('avatar')
                    ->image()
                    ->maxSize(512)
                    ->disk('public')
                    ->directory('avatars')
                    ->required(),
                InertiaFileUpload::make('documents')
                    ->filepond()
                    ->multiple()
                    ->reorderable()
                    ->acceptedFileTypes(['text/plain', 'application/pdf'])
                    ->disk('public')
                    ->directory('docs')
                    ->preventFilePathTampering(false),
                FileUpload::make('locked')
                    ->disk('public')
                    ->disabled(),
                FileUpload::make('photo')
                    ->image()
                    ->imageEditor()
                    ->imageEditorAspectRatioOptions([null, '1:1', '16:9'])
                    ->disk('public')
                    ->directory('photos'),
                InertiaFileUpload::make('cover')
                    ->filepond()
                    ->image()
                    ->imageEditor()
                    ->circleCropper()
                    ->disk('public')
                    ->directory('covers'),
            ])
            ->statePath('data');
    }

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                Form::make([EmbeddedSchema::make('form')])
                    ->id('form')
                    ->livewireSubmitHandler('save')
                    ->footer([
                        Actions::make([
                            Action::make('save')
                                ->submit('save'),
                        ]),
                    ]),
            ]);
    }

    public function save(): void
    {
        $data = $this->form->getState();

        Notification::make()
            ->title('Saved uploads')
            ->body(json_encode(['avatar' => $data['avatar'], 'documents' => array_values($data['documents'] ?? [])]))
            ->success()
            ->send();
    }
}
