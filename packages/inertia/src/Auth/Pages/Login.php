<?php

namespace Filament\Inertia\Auth\Pages;

use Filament\Auth\Pages\Concerns\AuthenticatesUsers;
use Filament\Inertia\Pages\SimplePage;

/**
 * The Inertia driver's `Login`. Its behaviour is in `Filament\Auth\Pages\Concerns\AuthenticatesUsers`, shared by both drivers.
 */
class Login extends SimplePage
{
    use AuthenticatesUsers;
}
