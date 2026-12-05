<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Schemas\Expressions\When;
use Filament\Schemas\Schema;
use Filament\Support\RawJs;
use Illuminate\Support\Str;

class ReactivityPage extends Page
{
    protected static ?string $slug = 'reactivity';

    protected static ?string $title = 'Reactivity';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'type' => 'person',
            'country' => 'fr',
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Select::make('type')
                    ->options([
                        'person' => 'Person',
                        'company' => 'Company',
                    ])
                    ->native(),
                TextInput::make('company_name')
                    ->required()
                    ->visible(When::field('type')->is('company')),
                TextInput::make('vat_number')
                    ->visible(RawJs::make("\$get('type') === 'company'")),
                TextInput::make('nickname')
                    ->disabled(When::field('type')->is('company')),
                TextInput::make('title')
                    ->live(onBlur: true)
                    ->afterStateUpdated(function (Set $set, ?string $state, ?string $old): void {
                        $set('slug', Str::slug($state ?? ''));
                        $set('previous_title', $old);
                    }),
                TextInput::make('slug')
                    ->helperText(fn (object $host, ?object $inertia, ?object $livewire): string => (($host === $this) ? 'host' : 'no host') . ' / ' . (($inertia === $this) ? 'inertia' : 'no inertia') . ' / ' . (($livewire === $this) ? 'livewire' : 'no livewire')),
                TextInput::make('previous_title'),
                Select::make('country')
                    ->options([
                        'fr' => 'France',
                        'jp' => 'Japan',
                    ])
                    ->native()
                    ->live(),
                Select::make('city')
                    ->options(fn (Get $get): array => match ($get('country')) {
                        'jp' => ['tokyo' => 'Tokyo', 'osaka' => 'Osaka'],
                        default => ['paris' => 'Paris', 'lyon' => 'Lyon'],
                    })
                    ->native(),
                Actions::make([
                    Action::make('fillSlug')
                        ->action(fn (Set $set, Get $get) => $set('slug', Str::slug($get('title') ?? '') . '-filled')),
                ])->key('slugActions'),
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
            ->title('Saved ' . ($data['company_name'] ?? $data['type']))
            ->success()
            ->send();
    }
}
