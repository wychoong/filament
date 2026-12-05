<?php

namespace Filament\Livewire\Auth\Pages;

use Filament\Auth\Pages\Concerns\EditsProfile;
use Filament\Facades\Filament;
use Filament\Livewire\Pages\Page;

/**
 * The Livewire driver's `EditProfile`. Its behaviour is in `Filament\Auth\Pages\Concerns\EditsProfile`, shared by both drivers.
 */
class EditProfile extends Page
{
    use EditsProfile;

    protected static bool $isDiscovered = false;

    protected string $view;
}

// Defines the older name of this class (`Filament\Auth\Pages\EditProfile`), which type declarations in applications use.
class_exists(\Filament\Auth\Pages\EditProfile::class);
