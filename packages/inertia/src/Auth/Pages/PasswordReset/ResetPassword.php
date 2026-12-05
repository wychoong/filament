<?php

namespace Filament\Inertia\Auth\Pages\PasswordReset;

use Filament\Auth\Pages\PasswordReset\Concerns\ResetsPassword;
use Filament\Inertia\Pages\SimplePage;

/**
 * The Inertia driver's `ResetPassword`. Its behaviour is in `Filament\Auth\Pages\PasswordReset\Concerns\ResetsPassword`, shared by both drivers.
 */
class ResetPassword extends SimplePage
{
    use ResetsPassword;
}
