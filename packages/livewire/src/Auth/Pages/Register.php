<?php

namespace Filament\Livewire\Auth\Pages;

use Filament\Auth\Pages\Concerns\RegistersUsers;
use Filament\Livewire\Pages\SimplePage;

/**
 * The Livewire driver's `Register`. Its behaviour is in `Filament\Auth\Pages\Concerns\RegistersUsers`, shared by both drivers.
 */
class Register extends SimplePage
{
    use RegistersUsers;
}

// Defines the older name of this class (`Filament\Auth\Pages\Register`), which type declarations in applications use.
class_exists(\Filament\Auth\Pages\Register::class);
