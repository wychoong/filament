<?php

namespace Filament\Inertia;

use Filament\Drivers\Contracts\PanelDriver;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Inertia\Http\Middleware\HandleInertiaRequests;
use Filament\Panel;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Route as RouteFacade;
use LogicException;

/**
 * Serves a panel's pages as Inertia pages.
 *
 * One route per page accepts every interaction with it: visits and table query strings (`GET`), form
 * submissions, actions and schema refreshes (`POST`, told apart by the `X-Filament-Endpoint` header).
 * Every interaction therefore passes the page's own middleware and authorisation.
 */
class InertiaPanelDriver implements PanelDriver
{
    public function registerPageRoute(Panel $panel, string $path, string $page): Route
    {
        if (! is_subclass_of($page, Component::class)) {
            throw new LogicException("The [{$panel->getId()}] panel is served by the Inertia driver (`->react()`), but its page [{$page}] is not an Inertia page. Extend the `Filament\\Inertia\\…` class of the page (such as `Filament\\Inertia\\Pages\\Page` or `Filament\\Inertia\\Resources\\Pages\\EditRecord`) instead of the Livewire one.");
        }

        return RouteFacade::match(['GET', 'HEAD', 'POST'], $path, PageController::class)
            ->defaults(PageController::PAGE_ROUTE_PARAMETER, $page)
            ->middleware(HandleInertiaRequests::class);
    }
}
