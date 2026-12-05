<?php

namespace Filament\Auth\Pages\EmailVerification;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Auth\Pages\EmailVerification\EmailVerificationPrompt` is the Livewire driver's `Filament\Livewire\Auth\Pages\EmailVerification\EmailVerificationPrompt`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Auth\Pages\EmailVerification\EmailVerificationPrompt` instead.
 */
LivewireAliases::alias(EmailVerificationPrompt::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class EmailVerificationPrompt extends \Filament\Livewire\Auth\Pages\EmailVerification\EmailVerificationPrompt {}
}
