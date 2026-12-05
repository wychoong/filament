<?php

namespace Filament\Livewire\Auth\Pages\EmailVerification;

use Filament\Auth\Pages\EmailVerification\Concerns\PromptsEmailVerification;
use Filament\Livewire\Pages\SimplePage;

/**
 * The Livewire driver's `EmailVerificationPrompt`. Its behaviour is in `Filament\Auth\Pages\EmailVerification\Concerns\PromptsEmailVerification`, shared by both drivers.
 */
class EmailVerificationPrompt extends SimplePage
{
    use PromptsEmailVerification;
}

// Defines the older name of this class (`Filament\Auth\Pages\EmailVerification\EmailVerificationPrompt`), which type declarations in applications use.
class_exists(\Filament\Auth\Pages\EmailVerification\EmailVerificationPrompt::class);
