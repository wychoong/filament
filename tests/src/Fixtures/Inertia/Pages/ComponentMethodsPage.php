<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Inertia\Pages\Page;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Inertia\CustomComponents\GreetingText;

/**
 * A component with an `#[Exposed]` method placed in the page's `content()` schema, not in a form.
 */
class ComponentMethodsPage extends Page
{
    protected static ?string $slug = 'component-methods';

    protected static ?string $title = 'Component methods';

    protected static bool $shouldRegisterNavigation = false;

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Greeting')
                    ->schema([
                        GreetingText::make('Hi')->key('greeting'),
                    ]),
            ]);
    }
}
