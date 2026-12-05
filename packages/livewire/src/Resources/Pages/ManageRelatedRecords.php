<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Resources\Pages\Concerns\ManagesRelatedRecords;
use Filament\Tables\Contracts\HasTable;

/**
 * The Livewire driver's `ManageRelatedRecords`. Its behaviour is in `Filament\Resources\Pages\Concerns\ManagesRelatedRecords`, shared by both drivers.
 */
class ManageRelatedRecords extends Page implements HasTable
{
    use ManagesRelatedRecords;
}

// Defines the older name of this class (`Filament\Resources\Pages\ManageRelatedRecords`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\ManageRelatedRecords::class);
