<?php

namespace Filament\Pages\Tenancy;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\Tenancy\EditTenantProfile` is the Livewire driver's `Filament\Livewire\Pages\Tenancy\EditTenantProfile`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Pages\Tenancy\EditTenantProfile` instead.
 */
LivewireAliases::alias(EditTenantProfile::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class EditTenantProfile extends \Filament\Livewire\Pages\Tenancy\EditTenantProfile {}
}
