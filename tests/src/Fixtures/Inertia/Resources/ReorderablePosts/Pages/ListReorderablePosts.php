<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts\Pages;

use Filament\Inertia\Resources\Pages\ListRecords;
use Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts\ReorderablePostResource;

class ListReorderablePosts extends ListRecords
{
    protected static string $resource = ReorderablePostResource::class;

    /**
     * The orders an application's override of `reorderTable()` received, which the reorder route must call.
     *
     * @var array<array<string>>
     */
    public static array $overriddenReorders = [];

    public function reorderTable(array $order, int | string | null $draggedRecordKey = null): void
    {
        static::$overriddenReorders[] = $order;

        parent::reorderTable($order, $draggedRecordKey);
    }
}
