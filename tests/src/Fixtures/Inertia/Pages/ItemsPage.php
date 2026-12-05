<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\Builder;
use Filament\Forms\Components\Builder\Block;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Repeater\TableColumn;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

/**
 * Repeaters (default, simple and table layouts, nested) and a builder in a `react()` panel.
 */
class ItemsPage extends Page
{
    protected static ?string $slug = 'items';

    protected static ?string $title = 'Items';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'members' => [
                ['name' => 'Dan', 'role' => 'admin', 'pets' => ['Rex']],
                ['name' => 'Zep', 'role' => 'editor', 'pets' => []],
            ],
            'emails' => ['dan@example.com'],
            'prices' => [
                ['label' => 'Small', 'amount' => '10'],
            ],
            'content' => [
                ['type' => 'heading', 'data' => ['text' => 'Hello']],
            ],
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Repeater::make('members')
                    ->schema([
                        TextInput::make('name')
                            ->required(),
                        Select::make('role')
                            ->options([
                                'admin' => 'Admin',
                                'editor' => 'Editor',
                            ]),
                        Repeater::make('pets')
                            ->simple(TextInput::make('pet')->required())
                            ->defaultItems(0),
                    ])
                    ->itemLabel(fn (array $state): ?string => $state['name'] ?? null)
                    ->collapsible()
                    ->cloneable()
                    ->reorderableWithButtons()
                    ->minItems(1)
                    ->maxItems(3)
                    ->columns(2),
                Repeater::make('emails')
                    ->simple(TextInput::make('email')->email()),
                Repeater::make('prices')
                    ->table([
                        TableColumn::make('Label'),
                        TableColumn::make('Amount')->markAsRequired(),
                    ])
                    ->schema([
                        TextInput::make('label'),
                        TextInput::make('amount')->required()->numeric(),
                    ]),
                Builder::make('content')
                    ->blocks([
                        Block::make('heading')
                            ->icon(Heroicon::H1)
                            ->schema([
                                TextInput::make('text')->required(),
                            ]),
                        Block::make('paragraph')
                            ->schema([
                                TextInput::make('body'),
                            ]),
                    ])
                    ->blockNumbers(),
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
            ->title('Saved items')
            ->body(json_encode([
                'members' => array_values(array_map(fn (array $member): array => [
                    'name' => $member['name'],
                    'pets' => array_values($member['pets'] ?? []),
                ], $data['members'])),
                'emails' => array_values($data['emails']),
                'prices' => array_values($data['prices']),
                'content' => array_values($data['content']),
            ]))
            ->success()
            ->send();
    }
}
