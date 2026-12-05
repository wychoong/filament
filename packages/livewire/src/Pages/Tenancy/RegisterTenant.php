<?php

namespace Filament\Livewire\Pages\Tenancy;

use Filament\Livewire\Pages\SimplePage;
use Filament\Pages\Tenancy\Concerns\RegistersTenant;

/**
 * The Livewire driver's `RegisterTenant`. Its behaviour is in `Filament\Pages\Tenancy\Concerns\RegistersTenant`, shared by both drivers.
 */
abstract class RegisterTenant extends SimplePage
{
    use RegistersTenant;
}

// Defines the older name of this class (`Filament\Pages\Tenancy\RegisterTenant`), which type declarations in applications use.
class_exists(\Filament\Pages\Tenancy\RegisterTenant::class);
