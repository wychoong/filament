<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Resources\Pages\Concerns\EditsRecord;

/**
 * The Livewire driver's `EditRecord`. Its behaviour is in `Filament\Resources\Pages\Concerns\EditsRecord`, shared by both drivers.
 */
class EditRecord extends Page
{
    use EditsRecord;
}

// Defines the older name of this class (`Filament\Resources\Pages\EditRecord`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\EditRecord::class);
