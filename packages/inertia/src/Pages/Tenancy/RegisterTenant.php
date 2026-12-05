<?php

namespace Filament\Inertia\Pages\Tenancy;

use Filament\Inertia\Pages\SimplePage;
use Filament\Pages\Tenancy\Concerns\RegistersTenant;

/**
 * The Inertia driver's `RegisterTenant`. Its behaviour is in `Filament\Pages\Tenancy\Concerns\RegistersTenant`, shared by both drivers.
 */
abstract class RegisterTenant extends SimplePage
{
    use RegistersTenant;
}
