<?php

namespace Filament\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\Dashboard` is the Livewire driver's `Filament\Livewire\Pages\Dashboard`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Pages\Dashboard` instead.
 */
LivewireAliases::alias(Dashboard::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class Dashboard extends \Filament\Livewire\Pages\Dashboard {}
}
