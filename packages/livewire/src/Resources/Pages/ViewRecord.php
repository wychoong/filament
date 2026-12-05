<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Resources\Pages\Concerns\ViewsRecord;

/**
 * The Livewire driver's `ViewRecord`. Its behaviour is in `Filament\Resources\Pages\Concerns\ViewsRecord`, shared by both drivers.
 */
class ViewRecord extends Page
{
    use ViewsRecord;
}

// Defines the older name of this class (`Filament\Resources\Pages\ViewRecord`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\ViewRecord::class);
