<?php

namespace Filament\Auth\Pages\PasswordReset;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\Pages\PasswordReset\ResetPassword` is the Livewire driver's `Filament\Livewire\Auth\Pages\PasswordReset\ResetPassword`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\Pages\PasswordReset\ResetPassword` instead.
 */
LivewireAliases::alias(ResetPassword::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class ResetPassword extends \Filament\Livewire\Auth\Pages\PasswordReset\ResetPassword {}
}
