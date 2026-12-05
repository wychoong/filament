<?php

namespace Filament\Clusters;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Clusters\Cluster` is the Livewire driver's `Filament\Livewire\Clusters\Cluster`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Clusters\Cluster` instead.
 */
LivewireAliases::alias(Cluster::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class Cluster extends \Filament\Livewire\Clusters\Cluster {}
}
