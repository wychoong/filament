<?php

namespace Filament\Auth\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\Pages\EditProfile` is the Livewire driver's `Filament\Livewire\Auth\Pages\EditProfile`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\Pages\EditProfile` instead.
 */
LivewireAliases::alias(EditProfile::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class EditProfile extends \Filament\Livewire\Auth\Pages\EditProfile {}
}
