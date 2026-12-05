<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\CheckboxList;
use Filament\Forms\Components\ColorPicker;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\KeyValue;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Slider;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\TimePicker;
use Filament\Forms\Components\ToggleButtons;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Str;

/**
 * Every simple and choice field in a `react()` panel, with the wrapper features (hints, hint actions, affix actions,
 * inline labels) and a select whose results and labels come from the server.
 */
class FieldsPage extends Page
{
    protected static ?string $slug = 'fields';

    protected static ?string $title = 'Fields';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    /**
     * @var array<string, string>
     */
    public const AUTHORS = [
        'dan' => 'Dan Harrin',
        'zep' => 'Zep Fietje',
        'alex' => 'Alex Six',
        'leandro' => 'Leandro Ferreira',
    ];

    public function mount(): void
    {
        $this->form->fill([
            'name' => 'Ada',
            'status' => 'draft',
            'tags' => ['php'],
            'priority' => 'medium',
            'secret' => 'hidden-value',
            'rating' => 40,
            'keywords' => ['laravel'],
            'meta' => ['color' => 'blue'],
            'color' => '#ff0000',
            'country' => 'fr',
            'languages' => ['en'],
            'author' => 'zep',
            'published_at' => '2026-12-10 14:30:00',
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Text')
                    ->schema([
                        TextInput::make('name')
                            ->required()
                            ->prefix('Dr.')
                            ->suffixIcon(Heroicon::User)
                            ->hint('Your full name')
                            ->hintIcon(Heroicon::InformationCircle, 'Shown on your profile')
                            ->hintAction(
                                Action::make('suggestName')
                                    ->label('Suggest')
                                    ->action(fn (Set $set) => $set('name', 'Grace Hopper')),
                            )
                            ->helperText('As on your passport.')
                            ->copyable(copyMessage: 'Name copied'),
                        TextInput::make('password')
                            ->password()
                            ->revealable(),
                        TextInput::make('phone')
                            ->mask('(999) 999-9999'),
                        TextInput::make('slug')
                            ->inlineLabel()
                            ->suffixAction(
                                Action::make('generateSlug')
                                    ->icon(Heroicon::ArrowPath)
                                    ->action(fn (Set $set, Get $get) => $set('slug', Str::slug($get('name') ?? ''))),
                            ),
                        Hidden::make('secret'),
                    ]),
                Section::make('Choices')
                    ->schema([
                        Radio::make('status')
                            ->options([
                                'draft' => 'Draft',
                                'published' => 'Published',
                            ])
                            ->descriptions([
                                'draft' => 'Only you can see it.',
                            ])
                            ->inline(),
                        CheckboxList::make('tags')
                            ->options([
                                'php' => 'PHP',
                                'laravel' => 'Laravel',
                                'react' => 'React',
                            ])
                            ->searchable()
                            ->bulkToggleable()
                            ->columns(3),
                        ToggleButtons::make('priority')
                            ->options([
                                'low' => 'Low',
                                'medium' => 'Medium',
                                'high' => 'High',
                            ])
                            ->colors([
                                'low' => 'gray',
                                'high' => 'danger',
                            ])
                            ->icons([
                                'high' => Heroicon::Fire,
                            ])
                            ->inline(),
                        ToggleButtons::make('size')
                            ->options([
                                's' => 'S',
                                'm' => 'M',
                                'l' => 'L',
                            ])
                            ->grouped(),
                        Slider::make('rating')
                            ->range(minValue: 0, maxValue: 100)
                            ->step(10)
                            ->tooltips(),
                        TagsInput::make('keywords')
                            ->suggestions(['filament', 'inertia'])
                            ->splitKeys(['Tab', ',']),
                        KeyValue::make('meta')
                            ->reorderable(),
                        ColorPicker::make('color'),
                    ]),
                Section::make('Selects and dates')
                    ->schema([
                        Select::make('country')
                            ->options([
                                'Europe' => [
                                    'fr' => 'France',
                                    'de' => 'Germany',
                                ],
                                'Asia' => [
                                    'jp' => 'Japan',
                                ],
                            ])
                            ->searchable(),
                        Select::make('languages')
                            ->options([
                                'en' => 'English',
                                'fr' => 'French',
                                'ja' => 'Japanese',
                            ])
                            ->multiple()
                            ->maxItems(2),
                        Select::make('author')
                            ->searchable()
                            ->getSearchResultsUsing(fn (string $search): array => collect(static::AUTHORS)
                                ->filter(fn (string $name): bool => str_contains(strtolower($name), strtolower($search)))
                                ->all())
                            ->getOptionLabelUsing(fn (?string $value): ?string => static::AUTHORS[$value] ?? null)
                            ->createOptionForm([
                                TextInput::make('name')
                                    ->required(),
                            ])
                            ->createOptionUsing(fn (array $data): string => Str::slug($data['name'])),
                        DateTimePicker::make('published_at')
                            ->native(false)
                            ->minDate('2026-12-01')
                            ->maxDate('2027-01-31')
                            ->disabledDates(['2026-12-25'])
                            ->displayFormat('d/m/Y H:i'),
                        DatePicker::make('starts_on'),
                        TimePicker::make('starts_at')
                            ->seconds(false),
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
        $data = $this->form->getState();

        Notification::make()
            ->title('Saved')
            ->body(json_encode($data))
            ->success()
            ->send();
    }
}
