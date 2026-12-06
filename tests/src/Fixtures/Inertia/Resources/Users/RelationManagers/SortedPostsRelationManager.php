<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers;

use Filament\Inertia\Resources\RelationManagers\RelationManager;
use Filament\Notifications\Notification;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

/**
 * A user's posts, reordered by their `sort` column through the resource's relation manager reorder route.
 */
class SortedPostsRelationManager extends RelationManager
{
    protected static string $relationship = 'posts';

    /**
     * The orders this relation manager's `reorderTable()` received.
     *
     * @var array<array<string>>
     */
    public static array $reorders = [];

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('title')
            ->columns([
                TextColumn::make('title'),
            ])
            ->defaultSort('sort')
            ->reorderable('sort')
            ->afterReordering(fn (array $order) => Notification::make()->title('Reordered posts ' . implode(',', $order))->send());
    }

    public function reorderTable(array $order, int | string | null $draggedRecordKey = null): void
    {
        static::$reorders[] = $order;

        parent::reorderTable($order, $draggedRecordKey);
    }
}
