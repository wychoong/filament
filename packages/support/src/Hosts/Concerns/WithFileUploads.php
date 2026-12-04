<?php

namespace Filament\Support\Hosts\Concerns;

use Filament\Support\Hosts\HostResolver;

/*
 * Resolves to `Livewire\WithFileUploads` on the Livewire host, and to the Inertia driver's
 * plain trait otherwise. See `HostResolver`.
 */
class_alias(HostResolver::getTraitClass('WithFileUploads'), WithFileUploads::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    trait WithFileUploads
    {
        use \Livewire\WithFileUploads;
    }
}
