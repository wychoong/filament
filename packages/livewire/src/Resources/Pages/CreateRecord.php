<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Resources\Pages\Concerns\CreatesRecord;

/**
 * The Livewire driver's `CreateRecord`. Its behaviour is in `Filament\Resources\Pages\Concerns\CreatesRecord`, shared by both drivers.
 */
class CreateRecord extends Page
{
    use CreatesRecord;
}

// Defines the older name of this class (`Filament\Resources\Pages\CreateRecord`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\CreateRecord::class);
