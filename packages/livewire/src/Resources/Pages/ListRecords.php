<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Resources\Pages\Concerns\ListsRecords;
use Filament\Tables\Contracts\HasTable;

/**
 * The Livewire driver's `ListRecords`. Its behaviour is in `Filament\Resources\Pages\Concerns\ListsRecords`, shared by both drivers.
 */
class ListRecords extends Page implements HasTable
{
    use ListsRecords;
}

// Defines the older name of this class (`Filament\Resources\Pages\ListRecords`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\ListRecords::class);
