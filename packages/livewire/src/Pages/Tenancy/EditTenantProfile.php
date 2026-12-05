<?php

namespace Filament\Livewire\Pages\Tenancy;

use Filament\Facades\Filament;
use Filament\Livewire\Pages\Page;
use Filament\Pages\Tenancy\Concerns\EditsTenantProfile;

/**
 * The Livewire driver's `EditTenantProfile`. Its behaviour is in `Filament\Pages\Tenancy\Concerns\EditsTenantProfile`, shared by both drivers.
 */
abstract class EditTenantProfile extends Page
{
    use EditsTenantProfile;

    protected static bool $isDiscovered = false;
}

// Defines the older name of this class (`Filament\Pages\Tenancy\EditTenantProfile`), which type declarations in applications use.
class_exists(\Filament\Pages\Tenancy\EditTenantProfile::class);
