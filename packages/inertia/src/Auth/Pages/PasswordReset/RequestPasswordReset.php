<?php

namespace Filament\Inertia\Auth\Pages\PasswordReset;

use Filament\Auth\Pages\PasswordReset\Concerns\RequestsPasswordReset;
use Filament\Inertia\Pages\SimplePage;

/**
 * The Inertia driver's `RequestPasswordReset`. Its behaviour is in `Filament\Auth\Pages\PasswordReset\Concerns\RequestsPasswordReset`, shared by both drivers.
 */
class RequestPasswordReset extends SimplePage
{
    use RequestsPasswordReset;
}
