<?php

namespace Filament\Livewire\Auth\Pages\PasswordReset;

use Filament\Auth\Pages\PasswordReset\Concerns\ResetsPassword;
use Filament\Livewire\Pages\SimplePage;

/**
 * The Livewire driver's `ResetPassword`. Its behaviour is in `Filament\Auth\Pages\PasswordReset\Concerns\ResetsPassword`, shared by both drivers.
 */
class ResetPassword extends SimplePage
{
    use ResetsPassword;
}

// Defines the older name of this class (`Filament\Auth\Pages\PasswordReset\ResetPassword`), which type declarations in applications use.
class_exists(\Filament\Auth\Pages\PasswordReset\ResetPassword::class);
