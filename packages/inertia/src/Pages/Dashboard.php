<?php

namespace Filament\Inertia\Pages;

use Filament\Facades\Filament;
use Filament\Pages\Concerns\RendersDashboard;

/**
 * The Inertia driver's `Dashboard`. Its behaviour is in `Filament\Pages\Concerns\RendersDashboard`, shared by both drivers.
 */
class Dashboard extends Page
{
    use RendersDashboard;

    protected static ?int $navigationSort = -2;
}
