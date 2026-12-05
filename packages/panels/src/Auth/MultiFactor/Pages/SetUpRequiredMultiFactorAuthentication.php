<?php

namespace Filament\Auth\MultiFactor\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication` is the Livewire driver's `Filament\Livewire\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication` instead.
 */
LivewireAliases::alias(SetUpRequiredMultiFactorAuthentication::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class SetUpRequiredMultiFactorAuthentication extends \Filament\Livewire\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication {}
}
