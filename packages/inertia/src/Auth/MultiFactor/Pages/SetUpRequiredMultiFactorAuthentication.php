<?php

namespace Filament\Inertia\Auth\MultiFactor\Pages;

use Filament\Auth\MultiFactor\Pages\Concerns\SetsUpRequiredMultiFactorAuthentication;
use Filament\Inertia\Pages\SimplePage;

/**
 * The Inertia driver's `SetUpRequiredMultiFactorAuthentication`. Its behaviour is in `Filament\Auth\MultiFactor\Pages\Concerns\SetsUpRequiredMultiFactorAuthentication`, shared by both drivers.
 */
class SetUpRequiredMultiFactorAuthentication extends SimplePage
{
    use SetsUpRequiredMultiFactorAuthentication;
}
