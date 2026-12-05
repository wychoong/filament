<?php

namespace Filament\Inertia\Resources\Pages;

use Filament\Resources\Pages\Concerns\ListsRecords;
use Filament\Tables\Contracts\HasTable;

/**
 * The Inertia driver's `ListRecords`. Its behaviour is in `Filament\Resources\Pages\Concerns\ListsRecords`, shared by both drivers.
 */
class ListRecords extends Page implements HasTable
{
    use ListsRecords;
}
