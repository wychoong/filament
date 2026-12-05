<?php

namespace Filament\Livewire\Auth\MultiFactor\Pages;

use Filament\Auth\MultiFactor\Pages\Concerns\SetsUpRequiredMultiFactorAuthentication;
use Filament\Livewire\Pages\SimplePage;

/**
 * The Livewire driver's `SetUpRequiredMultiFactorAuthentication`. Its behaviour is in `Filament\Auth\MultiFactor\Pages\Concerns\SetsUpRequiredMultiFactorAuthentication`, shared by both drivers.
 */
class SetUpRequiredMultiFactorAuthentication extends SimplePage
{
    use SetsUpRequiredMultiFactorAuthentication;
}

// Defines the older name of this class (`Filament\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication`), which type declarations in applications use.
class_exists(\Filament\Auth\MultiFactor\Pages\SetUpRequiredMultiFactorAuthentication::class);
