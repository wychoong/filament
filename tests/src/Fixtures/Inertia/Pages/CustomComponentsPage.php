<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Inertia\CustomComponents\StarRating;
use Filament\Tests\Fixtures\Inertia\CustomComponents\StarRatingColumn;
use Filament\Tests\Fixtures\Inertia\CustomComponents\StarRatingEntry;
use Filament\Tests\Fixtures\Inertia\CustomComponents\StarRatingWidget;
use Filament\Tests\Fixtures\Models\Post;

/**
 * A custom field (live, required), a custom entry, a custom table column and a custom header widget, each rendered by
 * a module the test application built itself and registered in PHP.
 */
class CustomComponentsPage extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'custom-components';

    protected static ?string $title = 'Custom components';

    protected static bool $shouldRegisterNavigation = false;

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill();
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->statePath('data')
            ->components([
                StarRating::make('rating')
                    ->label('Your rating')
                    ->helperText('Pick from one to five stars.')
                    ->required()
                    ->live()
                    ->afterStateUpdated(fn (Set $set, ?int $state) => $set('summary', filled($state) ? "Rated {$state} of 5" : null)),
                TextInput::make('summary')
                    ->readOnly(),
            ]);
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
                            Action::make('save')->submit('save'),
                        ]),
                    ]),
                Section::make('Average')
                    ->schema([
                        StarRatingEntry::make('stars')
                            ->label('Site rating')
                            ->state(4),
                    ]),
                EmbeddedTable::make(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->query(Post::query())
            ->columns([
                TextColumn::make('title'),
                StarRatingColumn::make('rating'),
            ]);
    }

    /**
     * @return array<class-string>
     */
    protected function getHeaderWidgets(): array
    {
        return [StarRatingWidget::class];
    }

    public function save(): void
    {
        $data = $this->form->getState();

        Notification::make()
            ->title("Saved a rating of {$data['rating']}")
            ->success()
            ->send();
    }
}
