<?php

namespace Filament\Livewire\Pages;

use Filament\Facades\Filament;
use Filament\Pages\Concerns\RendersDashboard;

/**
 * The Livewire driver's `Dashboard`. Its behaviour is in `Filament\Pages\Concerns\RendersDashboard`, shared by both drivers.
 */
class Dashboard extends Page
{
    use RendersDashboard;

    protected static ?int $navigationSort = -2;
}

// Defines the older name of this class (`Filament\Pages\Dashboard`), which type declarations in applications use.
class_exists(\Filament\Pages\Dashboard::class);
