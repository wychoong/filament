<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Inertia\Pages\Page;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Inertia\CustomComponents\BrokenField;

/**
 * A field whose registered module cannot be loaded.
 */
class MissingModulePage extends Page
{
    protected static ?string $slug = 'missing-module';

    protected static ?string $title = 'Missing module';

    protected static bool $shouldRegisterNavigation = false;

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function form(Schema $schema): Schema
    {
        return $schema
            ->statePath('data')
            ->components([
                BrokenField::make('broken'),
            ]);
    }

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                EmbeddedSchema::make('form'),
            ]);
    }
}
