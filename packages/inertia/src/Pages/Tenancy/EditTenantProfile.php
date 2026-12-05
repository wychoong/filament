<?php

namespace Filament\Inertia\Pages\Tenancy;

use Filament\Facades\Filament;
use Filament\Inertia\Pages\Page;
use Filament\Pages\Tenancy\Concerns\EditsTenantProfile;

/**
 * The Inertia driver's `EditTenantProfile`. Its behaviour is in `Filament\Pages\Tenancy\Concerns\EditsTenantProfile`, shared by both drivers.
 */
abstract class EditTenantProfile extends Page
{
    use EditsTenantProfile;

    protected static bool $isDiscovered = false;
}
