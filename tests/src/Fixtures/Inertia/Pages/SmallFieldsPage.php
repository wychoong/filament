<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\MorphToSelect;
use Filament\Forms\Components\OneTimeCodeInput;
use Filament\Forms\Components\Select;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Models\Image;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;

/**
 * The smaller fields of round 5 in a `react()` panel: a one-time code that submits the form when complete, a
 * polymorphic select, a multiple select with reorderable badges and an avatar upload.
 */
class SmallFieldsPage extends Page
{
    protected static ?string $slug = 'small-fields';

    protected static ?string $title = 'Small fields';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'languages' => ['en', 'fr', 'ja'],
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                OneTimeCodeInput::make('code')
                    ->length(4)
                    ->submitOnCompletion(),
                MorphToSelect::make('imageable')
                    ->label('Shown on')
                    ->types([
                        MorphToSelect\Type::make(Post::class)->titleAttribute('title'),
                        MorphToSelect\Type::make(User::class)->titleAttribute('name'),
                    ]),
                Select::make('languages')
                    ->options([
                        'en' => 'English',
                        'fr' => 'French',
                        'ja' => 'Japanese',
                    ])
                    ->multiple()
                    ->reorderable(),
                FileUpload::make('avatar')
                    ->avatar()
                    ->image()
                    ->disk('public'),
            ])
            ->model(Image::class)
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
            ->title('Saved')
            ->body(json_encode($data))
            ->success()
            ->send();
    }
}
