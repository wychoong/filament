<?php

namespace Filament\Support\Drivers;

use Filament\Support\Hosts\Hosts;

/**
 * Which front-end drivers are installed: each driver package registers its host driver when its service provider
 * registers (`filament/livewire`, `filament/inertia`).
 */
class InstalledDrivers
{
    public static function hasLivewire(): bool
    {
        return Hosts::hasDriver('livewire');
    }

    public static function hasInertia(): bool
    {
        return Hosts::hasDriver('inertia');
    }
}
