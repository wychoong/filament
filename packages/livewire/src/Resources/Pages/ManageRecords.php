<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Resources\Pages\Concerns\ManagesRecords;

/**
 * The Livewire driver's `ManageRecords`. Its behaviour is in `Filament\Resources\Pages\Concerns\ManagesRecords`, shared by both drivers.
 */
class ManageRecords extends ListRecords
{
    use ManagesRecords;
}

// Defines the older name of this class (`Filament\Resources\Pages\ManageRecords`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\ManageRecords::class);
