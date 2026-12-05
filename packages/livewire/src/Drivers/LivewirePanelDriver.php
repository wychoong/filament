<?php

namespace Filament\Livewire\Drivers;

use Filament\Drivers\Contracts\PanelDriver;
use Filament\Panel;
use Illuminate\Routing\Route;
use Illuminate\Support\Str;
use Livewire\Component;
use Livewire\Finder\Finder;
use Livewire\Livewire;
use ReflectionClass;
use Illuminate\Support\Facades\Route as RouteFacade;
use LogicException;

/**
 * Serves pages as full-page Livewire components. This belongs to the Livewire driver.
 */
class LivewirePanelDriver implements PanelDriver
{
    public function registerPageRoute(Panel $panel, string $path, string $page): Route
    {
        if (! $this->isComponent($page)) {
            throw new LogicException("The [{$panel->getId()}] panel is served by Livewire, but its page [{$page}] is not a Livewire page. Extend the `Filament\\Livewire\\…` class of the page (or its older name, such as `Filament\\Pages\\Page`), or serve the panel with `->react()`.");
        }

        // Filament's own pages are routed by their older names (aliases of the `Filament\\Livewire\\…` classes), so
        // Livewire names their components as before. `static::class` in a page's route registration is the real class.
        if (str_starts_with($page, 'Filament\\Livewire\\') && class_exists($olderName = 'Filament\\' . substr($page, strlen('Filament\\Livewire\\')))) {
            $page = $olderName;
        }

        return RouteFacade::get($path, $page);
    }

    public function isComponent(string $class): bool
    {
        return is_subclass_of($class, Component::class);
    }

    public function getComponentRegistration(string $component): array
    {
        [$namespace, $componentName] = app(Finder::class)->parseNamespaceAndName($component);

        $class = class_exists($component) ? (new ReflectionClass($component))->getName() : $component;

        // The older name of a Filament page (`Filament\\Auth\\Pages\\EditProfile`) is an alias of its Livewire class.
        // Livewire looks components up by their real class, and names a component given by the alias the way it
        // names any unregistered class, so the alias is registered under that name.
        if ($class !== $component) {
            $componentName = app('livewire.finder')->normalizeName($component);
        }

        return [$componentName, $class];
    }

    public function registerComponents(array $components): void
    {
        foreach ($components as $componentName => $componentClass) {
            Livewire::component($componentName, $componentClass);
        }
    }

    public function registerPersistentMiddleware(array $middleware): void
    {
        Livewire::addPersistentMiddleware(array_map(
            static fn (string $middleware): string => Str::before($middleware, ':'),
            $middleware,
        ));
    }
}
