<?php

namespace Filament\Drivers\Contracts;

use Filament\Panel;
use Illuminate\Routing\Route;

/**
 * A front-end driver serves a panel's pages. `filament/livewire` and `filament/inertia` each provide one.
 */
interface PanelDriver
{
    /**
     * Registers the route that serves a page class. Any extra routes the driver needs for the page
     * (such as the Inertia driver's action endpoint) are registered here too, so that defining an
     * action, field or filter never registers a route.
     *
     * @param  class-string  $page
     */
    public function registerPageRoute(Panel $panel, string $path, string $page): Route;
}
