<?php

namespace Filament\Support\Drivers;

/**
 * Which front-end drivers are installed. Livewire's hooks, components, testing helpers and middleware are
 * only registered when Livewire is (it is required by `filament/livewire`), so an application with only
 * `filament/inertia` never loads a `Livewire\` class.
 */
class InstalledDrivers
{
    protected static ?bool $hasLivewire = null;

    public static function hasLivewire(): bool
    {
        return static::$hasLivewire ??= class_exists('Livewire\\Component');
    }
}
