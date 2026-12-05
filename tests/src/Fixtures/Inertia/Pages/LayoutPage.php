<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\Callout;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\EmptyState;
use Filament\Schemas\Components\Fieldset;
use Filament\Schemas\Components\Flex;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\FusedGroup;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Components\Html;
use Filament\Schemas\Components\Image;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Text;
use Filament\Schemas\Components\UnorderedList;
use Filament\Schemas\Components\Wizard;
use Filament\Schemas\Components\Wizard\Step;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\HtmlString;

/**
 * Every layout and "prime" schema component in a `react()` panel, and a wizard whose steps are validated on the server.
 */
class LayoutPage extends Page
{
    protected static ?string $slug = 'layout';

    protected static ?string $title = 'Layout';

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
            ->components([
                Callout::make('Heads up')
                    ->description('This page shows every layout component.')
                    ->info()
                    ->footer([
                        Action::make('learnMore')->url('https://filamentphp.com'),
                    ]),
                Fieldset::make('Address')
                    ->schema([
                        TextInput::make('street'),
                        TextInput::make('city'),
                    ]),
                Flex::make([
                    TextInput::make('first_name')->grow(),
                    TextInput::make('initial')->grow(false),
                ]),
                Group::make([
                    TextInput::make('nickname'),
                ]),
                FusedGroup::make([
                    TextInput::make('amount')->required(),
                    TextInput::make('currency'),
                ])
                    ->label('Price')
                    ->columns(2),
                EmptyState::make('No projects')
                    ->description('Create one to get started.')
                    ->icon(Heroicon::OutlinedFolder),
                Image::make('https://filamentphp.com/favicon.ico', 'Filament logo')
                    ->imageHeight('2rem')
                    ->tooltip('Logo'),
                UnorderedList::make([
                    Text::make('First item'),
                    Text::make('Second item'),
                ]),
                Html::make(new HtmlString('<strong class="fixture-html">Bold HTML</strong>')),
                Wizard::make([
                    Step::make('Account')
                        ->description('Who you are')
                        ->schema([
                            TextInput::make('email')
                                ->email()
                                ->required(),
                        ]),
                    Step::make('Profile')
                        ->icon(Heroicon::User)
                        ->schema([
                            TextInput::make('bio')
                                ->required(),
                        ]),
                    Step::make('Done')
                        ->schema([
                            Text::make('All set.'),
                        ]),
                ])
                    ->persistStepInQueryString(),
            ])
            ->statePath('data');
    }

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make()
                    ->schema([
                        Form::make([EmbeddedSchema::make('form')])
                            ->id('form')
                            ->livewireSubmitHandler('save')
                            ->footer([
                                Actions::make([
                                    Action::make('save')
                                        ->submit('save'),
                                ]),
                            ]),
                    ]),
            ]);
    }

    public function save(): void
    {
        $this->form->getState();

        Notification::make()
            ->title('Saved layout')
            ->success()
            ->send();
    }
}
