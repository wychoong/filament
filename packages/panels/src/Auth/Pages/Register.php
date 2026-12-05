<?php

namespace Filament\Auth\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\Pages\Register` is the Livewire driver's `Filament\Livewire\Auth\Pages\Register`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\Pages\Register` instead.
 */
LivewireAliases::alias(Register::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class Register extends \Filament\Livewire\Auth\Pages\Register {}
}
