<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Expressions\When;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class TabsPage extends Page
{
    protected static ?string $slug = 'tabs';

    protected static ?string $title = 'Tabs';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'kind' => 'person',
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Tabs::make('Settings')
                    ->persistTabInQueryString()
                    ->tabs([
                        Tab::make('General')
                            ->icon(Heroicon::OutlinedCog6Tooth)
                            ->schema([
                                Select::make('kind')
                                    ->options([
                                        'person' => 'Person',
                                        'company' => 'Company',
                                    ])
                                    ->native(),
                            ]),
                        Tab::make('Billing')
                            ->badge('3')
                            ->badgeColor('danger')
                            ->schema([
                                TextInput::make('vat')
                                    ->label('VAT number')
                                    ->required(),
                            ]),
                        Tab::make('Company')
                            ->visible(When::field('kind')->is('company'))
                            ->schema([
                                TextInput::make('company_name'),
                            ]),
                    ]),
                Tabs::make('Vertical')
                    ->vertical()
                    ->contained(false)
                    ->activeTab(2)
                    ->tabs([
                        Tab::make('First')
                            ->schema([
                                TextInput::make('first'),
                            ]),
                        Tab::make('Second')
                            ->schema([
                                TextInput::make('second'),
                            ]),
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
            ->title("Saved {$data['vat']}")
            ->success()
            ->send();
    }
}
