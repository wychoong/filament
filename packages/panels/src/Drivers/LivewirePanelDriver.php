<?php

namespace Filament\Drivers;

use Filament\Drivers\Contracts\PanelDriver;
use Filament\Panel;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Route as RouteFacade;
use LogicException;

/**
 * Serves pages as full-page Livewire components. This belongs to the Livewire driver.
 */
class LivewirePanelDriver implements PanelDriver
{
    public function registerPageRoute(Panel $panel, string $path, string $page): Route
    {
        if (! is_subclass_of($page, 'Livewire\\Component')) {
            throw new LogicException("The [{$panel->getId()}] panel is served by Livewire, but its page [{$page}] is not a Livewire page. Extend the `Filament\\Livewire\\…` class of the page (or its older name, such as `Filament\\Pages\\Page`), or serve the panel with `->react()`.");
        }

        // Filament's own pages are routed by their older names (aliases of the `Filament\\Livewire\\…` classes), so
        // Livewire names their components as before. `static::class` in a page's route registration is the real class.
        if (str_starts_with($page, 'Filament\\Livewire\\') && class_exists($olderName = 'Filament\\' . substr($page, strlen('Filament\\Livewire\\')))) {
            $page = $olderName;
        }

        return RouteFacade::get($path, $page);
    }
}
