<?php

namespace Filament\Drivers;

use Filament\Drivers\Contracts\PanelDriver;
use Filament\Panel;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Route as RouteFacade;

/**
 * Serves pages as full-page Livewire components. This belongs to the Livewire driver.
 */
class LivewirePanelDriver implements PanelDriver
{
    public function registerPageRoute(Panel $panel, string $path, string $page): Route
    {
        return RouteFacade::get($path, $page);
    }
}
