<?php

namespace Filament\Support\Hosts\Concerns;

use Filament\Support\Hosts\HostResolver;

/*
 * Resolves to `Livewire\WithPagination` on the Livewire host, and to the Inertia driver's
 * plain pagination trait otherwise. See `HostResolver`.
 */
class_alias(HostResolver::getTraitClass('WithPagination'), WithPagination::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    trait WithPagination
    {
        use \Livewire\WithPagination;
    }
}
