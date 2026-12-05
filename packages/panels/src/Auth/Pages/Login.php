<?php

namespace Filament\Auth\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\Pages\Login` is the Livewire driver's `Filament\Livewire\Auth\Pages\Login`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\Pages\Login` instead.
 */
LivewireAliases::alias(Login::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class Login extends \Filament\Livewire\Auth\Pages\Login {}
}
