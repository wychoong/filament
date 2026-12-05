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

    /**
     * Whether a class is a component this driver serves (a page, relation manager, widget or layout component).
     */
    public function isComponent(string $class): bool;

    /**
     * The name a component is registered under with the driver, and the class registered. A panel caches them.
     *
     * @return array{0: string, 1: class-string}
     */
    public function getComponentRegistration(string $component): array;

    /**
     * Registers a panel's components with the driver, keyed by the names `getComponentRegistration()` gave them.
     *
     * @param  array<string, class-string>  $components
     */
    public function registerComponents(array $components): void;

    /**
     * Registers middleware that the driver re-applies when it handles a request for a page outside the page's own
     * route (Livewire's persistent middleware). Middleware names may carry parameters after a colon.
     *
     * @param  array<string>  $middleware
     */
    public function registerPersistentMiddleware(array $middleware): void;
}
