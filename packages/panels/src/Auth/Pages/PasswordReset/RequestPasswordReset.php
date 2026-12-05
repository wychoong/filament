<?php

namespace Filament\Auth\Pages\PasswordReset;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\Pages\PasswordReset\RequestPasswordReset` is the Livewire driver's `Filament\Livewire\Auth\Pages\PasswordReset\RequestPasswordReset`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\Pages\PasswordReset\RequestPasswordReset` instead.
 */
LivewireAliases::alias(RequestPasswordReset::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class RequestPasswordReset extends \Filament\Livewire\Auth\Pages\PasswordReset\RequestPasswordReset {}
}
