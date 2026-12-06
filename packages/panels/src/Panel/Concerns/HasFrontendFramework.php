<?php

namespace Filament\Panel\Concerns;

use Closure;
use Filament\Drivers\Contracts\PanelDriver;
use Filament\Enums\FrontendFramework;
use Filament\Facades\Filament;
use Filament\Pages\BasePage;
use Filament\Panel;
use Filament\Support\Drivers\DriverClasses;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Route as RouteFacade;
use LogicException;

trait HasFrontendFramework
{
    protected ?FrontendFramework $frontendFramework = null;

    public function frontendFramework(?FrontendFramework $framework): static
    {
        if ($framework === FrontendFramework::Svelte) {
            throw new LogicException("The [{$framework->value}] front end is not supported yet. Use [react], [vue] or [livewire].");
        }

        $this->frontendFramework = $framework;

        return $this;
    }

    /**
     * Serves this panel with Livewire, the default when `filament/livewire` is installed. Needs `filament/livewire`.
     */
    public function livewire(): static
    {
        return $this->frontendFramework(FrontendFramework::Livewire);
    }

    /**
     * Serves this panel with the Inertia driver's React front end. Needs `filament/inertia`.
     */
    public function react(): static
    {
        return $this->frontendFramework(FrontendFramework::React);
    }

    /**
     * Serves this panel with the Inertia driver's Vue front end. Needs `filament/inertia`.
     */
    public function vue(): static
    {
        return $this->frontendFramework(FrontendFramework::Vue);
    }

    public function svelte(): static
    {
        return $this->frontendFramework(FrontendFramework::Svelte);
    }

    /**
     * When no framework is chosen, the panel uses Livewire if `filament/livewire` is installed, and
     * React if only `filament/inertia` is.
     */
    public function getFrontendFramework(): FrontendFramework
    {
        if ($this->frontendFramework) {
            return $this->frontendFramework;
        }

        if ((! Filament::hasFrontendDriver('livewire')) && Filament::hasFrontendDriver('inertia')) {
            return FrontendFramework::React;
        }

        return FrontendFramework::Livewire;
    }

    public function usesInertia(): bool
    {
        return $this->getFrontendFramework()->usesInertia();
    }

    /**
     * Filament's built-in pages are given to panels by their older names (`Login::class`, `Dashboard::class`),
     * which are the Livewire driver's classes. A `->react()` panel uses their Inertia classes instead
     * (`Filament\\Inertia\\Auth\\Pages\\Login`). The older name is never loaded here, so this works without
     * `filament/livewire`.
     */
    public function resolveDriverPage(mixed $page): mixed
    {
        // A Livewire panel keeps the older names, which are aliases of the Livewire classes, so Livewire names the
        // components as before.
        if (
            (! $this->usesInertia()) ||
            (! is_string($page)) ||
            (! str_starts_with($page, 'Filament\\')) ||
            str_starts_with($page, 'Filament\\Livewire\\') ||
            str_starts_with($page, 'Filament\\Inertia\\')
        ) {
            return $page;
        }

        $driverPage = 'Filament\\Inertia\\' . substr($page, strlen('Filament\\'));

        return class_exists($driverPage) ? $driverPage : $page;
    }

    /**
     * Registers the route of an authentication page (login, registration, password reset…): a page class is
     * served by the panel's front-end driver, as every other page is; any other action is a plain route.
     *
     * @param  string | Closure | array<mixed> | null  $action
     */
    public static function registerAuthRoute(Panel $panel, string $slug, string | Closure | array | null $action): Route
    {
        if (is_string($action) && DriverClasses::isSubclassOf($action, BasePage::class)) {
            return $panel->getFrontendDriver()->registerPageRoute($panel, $slug, $action);
        }

        return RouteFacade::get($slug, $action);
    }

    public function getFrontendDriver(): PanelDriver
    {
        return Filament::getFrontendDriver($this->getFrontendFramework()->getDriver(), panel: $this);
    }
}
