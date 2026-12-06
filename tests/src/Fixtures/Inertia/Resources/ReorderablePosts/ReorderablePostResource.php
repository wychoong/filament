<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts;

use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts\Pages\ListReorderablePosts;
use Filament\Tests\Fixtures\Models\Post;
use Illuminate\Database\Eloquent\Builder;

/**
 * Published posts reordered by their `sort` column through the resource's reorder route, paginated when not
 * reordering.
 */
class ReorderablePostResource extends Resource
{
    protected static ?string $model = Post::class;

    protected static ?string $slug = 'reorderable-posts';

    public static bool $isReorderAuthorized = true;

    public static bool $isReorderable = true;

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query): Builder => $query->where('is_published', true))
            ->recordTitleAttribute('title')
            ->columns([
                TextColumn::make('title'),
            ])
            ->defaultSort('sort')
            ->paginated([2])
            ->reorderable('sort', fn (): bool => static::$isReorderable)
            ->authorizeReorder(fn (): bool => static::$isReorderAuthorized)
            ->afterReordering(fn (array $order) => Notification::make()->title('Reordered ' . implode(',', $order))->send());
    }

    public static function getPages(): array
    {
        return [
            'index' => ListReorderablePosts::route('/'),
        ];
    }
}
