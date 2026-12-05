<?php

namespace Filament\Livewire\Auth\Pages;

use Filament\Auth\Pages\Concerns\AuthenticatesUsers;
use Filament\Livewire\Pages\SimplePage;

/**
 * The Livewire driver's `Login`. Its behaviour is in `Filament\Auth\Pages\Concerns\AuthenticatesUsers`, shared by both drivers.
 */
class Login extends SimplePage
{
    use AuthenticatesUsers;
}

// Defines the older name of this class (`Filament\Auth\Pages\Login`), which type declarations in applications use.
class_exists(\Filament\Auth\Pages\Login::class);
