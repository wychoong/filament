<?php

namespace Filament\Pages\Tenancy;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\Tenancy\RegisterTenant` is the Livewire driver's `Filament\Livewire\Pages\Tenancy\RegisterTenant`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Pages\Tenancy\RegisterTenant` instead.
 */
LivewireAliases::alias(RegisterTenant::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class RegisterTenant extends \Filament\Livewire\Pages\Tenancy\RegisterTenant {}
}
