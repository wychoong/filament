<?php

namespace Filament\Inertia\Auth\Pages\EmailVerification;

use Filament\Auth\Pages\EmailVerification\Concerns\PromptsEmailVerification;
use Filament\Inertia\Pages\SimplePage;

/**
 * The Inertia driver's `EmailVerificationPrompt`. Its behaviour is in `Filament\Auth\Pages\EmailVerification\Concerns\PromptsEmailVerification`, shared by both drivers.
 */
class EmailVerificationPrompt extends SimplePage
{
    use PromptsEmailVerification;
}
