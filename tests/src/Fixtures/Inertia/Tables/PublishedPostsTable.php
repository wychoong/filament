<?php

namespace Filament\Tests\Fixtures\Inertia\Tables;

use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;

/**
 * Published posts, searchable and sortable by title, filterable by rating, two to a page: the table of the table select
 * fields of `TableSelectPage`.
 */
class PublishedPostsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->query(Post::query()->where('is_published', true))
            ->columns([
                TextColumn::make('title')
                    ->searchable()
                    ->sortable(),
                TextColumn::make('rating'),
            ])
            ->filters([
                SelectFilter::make('rating')
                    ->options([1 => 'One', 5 => 'Five']),
            ])
            ->defaultSort('title')
            ->paginated([2, 5]);
    }
}
