<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Inertia\Pages\Page;
use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Inertia\Components\Rating;

class CustomViewsPage extends Page
{
    protected static ?string $slug = 'custom-views';

    protected static ?string $title = 'Custom views';

    protected string $view = 'fixtures.custom-views-page';

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                Rating::make(),
            ]);
    }
}
