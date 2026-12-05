<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class SpikePage extends Page
{
    protected static ?string $slug = 'spike';

    protected static ?string $title = 'Spike';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'name' => 'Dan',
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Profile')
                    ->description('How other people see you.')
                    ->icon(Heroicon::OutlinedUser)
                    ->columns(2)
                    ->schema([
                        TextInput::make('name')
                            ->required()
                            ->maxLength(20),
                        Select::make('role')
                            ->options([
                                'editor' => 'Editor',
                                'viewer' => 'Viewer',
                            ])
                            ->native(),
                        Textarea::make('bio')
                            ->helperText('A few words about yourself.')
                            ->columnSpanFull(),
                        Toggle::make('is_public'),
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
                    ->livewireSubmitHandler('save'),
            ]);
    }

    public function save(): void
    {
        $data = $this->form->getState();

        Notification::make()
            ->title("Saved {$data['name']}")
            ->success()
            ->send();
    }
}
