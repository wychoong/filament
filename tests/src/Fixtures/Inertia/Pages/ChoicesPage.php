<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Forms\Components\ToggleButtons;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Fieldset;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Grid;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;

/**
 * The form fields and layout components every front end renders (choice fields, the JavaScript select with client
 * and server search and several values, a toggle, a textarea, masks, a hidden field, `Fieldset`, `Grid`, `Group`),
 * so the same browser walk runs against the React and the Vue panels.
 */
class ChoicesPage extends Page
{
    protected static ?string $slug = 'choices';

    protected static ?string $title = 'Choices';

    public const AUTHORS = [
        'dan' => 'Dan Harrin',
        'zep' => 'Zep Fietje',
        'alex' => 'Alex Six',
    ];

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill(['token' => 'abc']);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Choices')
                    ->columns(2)
                    ->schema([
                        Radio::make('plan')
                            ->options(['free' => 'Free', 'pro' => 'Pro'])
                            ->descriptions(['pro' => 'Everything'])
                            ->required(),
                        CheckboxList::make('frameworks')
                            ->options(['laravel' => 'Laravel', 'react' => 'React', 'vue' => 'Vue'])
                            ->searchable()
                            ->bulkToggleable(),
                        ToggleButtons::make('priority')
                            ->options(['low' => 'Low', 'high' => 'High'])
                            ->inline(),
                        Toggle::make('is_featured'),
                    ]),
                Fieldset::make('Selects')
                    ->schema([
                        Select::make('country')
                            ->options(['Europe' => ['fr' => 'France', 'de' => 'Germany'], 'Asia' => ['jp' => 'Japan']])
                            ->searchable(),
                        Select::make('languages')
                            ->options(['en' => 'English', 'fr' => 'French', 'ja' => 'Japanese'])
                            ->multiple()
                            ->maxItems(2),
                        Select::make('author')
                            ->searchable()
                            ->getSearchResultsUsing(fn (string $search): array => collect(static::AUTHORS)
                                ->filter(fn (string $name): bool => str_contains(strtolower($name), strtolower($search)))
                                ->all())
                            ->getOptionLabelUsing(fn (?string $value): ?string => static::AUTHORS[$value] ?? null),
                    ]),
                Grid::make(2)
                    ->schema([
                        Group::make([
                            TextInput::make('phone')
                                ->mask('(999) 999-9999'),
                        ]),
                        Textarea::make('notes')
                            ->autosize(),
                        Hidden::make('token'),
                    ]),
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
        Notification::make()
            ->title('Saved')
            ->body(json_encode($this->form->getState()))
            ->success()
            ->send();
    }
}
