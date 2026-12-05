<?php

namespace Filament\Support\Hosts;

use Closure;
use Filament\Support\Hosts\Contracts\HostDriver;
use LogicException;

/**
 * The registry of front-end drivers that drive host components. Shared code asks it for the driver of a host
 * (`Hosts::for($this)->hasRedirect($this)`) instead of calling Livewire or Inertia itself.
 *
 * A host that no registered driver drives (a plain object in a unit test) gets `PlainHostDriver`, which keeps
 * request state in memory and treats every request as a first render.
 */
class Hosts
{
    /**
     * @var array<string, HostDriver>
     */
    protected static array $drivers = [];

    protected static ?HostDriver $plainDriver = null;

    /**
     * @var ?Closure(string, array<string, mixed>, ?string): string
     */
    protected static ?Closure $renderNestedComponentUsing = null;

    public static function registerDriver(string $name, HostDriver $driver): void
    {
        static::$drivers[$name] = $driver;
    }

    public static function hasDriver(string $name): bool
    {
        return array_key_exists($name, static::$drivers);
    }

    public static function for(object | string $host): HostDriver
    {
        foreach (static::$drivers as $driver) {
            if ($driver->drives($host)) {
                return $driver;
            }
        }

        return static::$plainDriver ??= new PlainHostDriver;
    }

    /**
     * Sets how a component that renders another component inside its own HTML (such as a `Livewire` schema
     * component, `LivewireField` or `TableSelect`) renders it. Registered by the Livewire driver.
     *
     * @param  ?Closure(string, array<string, mixed>, ?string): string  $callback
     */
    public static function renderNestedComponentUsing(?Closure $callback): void
    {
        static::$renderNestedComponentUsing = $callback;
    }

    /**
     * @param  array<string, mixed>  $properties
     */
    public static function renderNestedComponent(string $component, array $properties = [], ?string $key = null): string
    {
        if (! static::$renderNestedComponentUsing) {
            throw new LogicException("The component [{$component}] is rendered into HTML by the Livewire driver, which is not installed. Run `composer require filament/livewire`.");
        }

        return (static::$renderNestedComponentUsing)($component, $properties, $key);
    }
}
