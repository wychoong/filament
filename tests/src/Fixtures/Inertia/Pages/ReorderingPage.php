<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;

/**
 * A table of published posts whose records are reordered by their `sort` column, paginated when not reordering.
 */
class ReorderingPage extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'reordering';

    protected static ?string $title = 'Reordering';

    protected static bool $shouldRegisterNavigation = false;

    public static bool $isReorderAuthorized = true;

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                EmbeddedTable::make(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->query(Post::query()->where('is_published', true))
            ->recordTitleAttribute('title')
            ->columns([
                TextColumn::make('title'),
            ])
            ->defaultSort('sort')
            ->paginated([2])
            ->reorderable('sort')
            ->authorizeReorder(fn (): bool => static::$isReorderAuthorized)
            ->afterReordering(fn (array $order) => Notification::make()->title('Reordered ' . implode(',', $order))->send());
    }
}
