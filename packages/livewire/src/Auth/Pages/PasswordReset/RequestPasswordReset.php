<?php

namespace Filament\Livewire\Auth\Pages\PasswordReset;

use Filament\Auth\Pages\PasswordReset\Concerns\RequestsPasswordReset;
use Filament\Livewire\Pages\SimplePage;

/**
 * The Livewire driver's `RequestPasswordReset`. Its behaviour is in `Filament\Auth\Pages\PasswordReset\Concerns\RequestsPasswordReset`, shared by both drivers.
 */
class RequestPasswordReset extends SimplePage
{
    use RequestsPasswordReset;
}

// Defines the older name of this class (`Filament\Auth\Pages\PasswordReset\RequestPasswordReset`), which type declarations in applications use.
class_exists(\Filament\Auth\Pages\PasswordReset\RequestPasswordReset::class);
