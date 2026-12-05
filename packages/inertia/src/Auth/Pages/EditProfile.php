<?php

namespace Filament\Inertia\Auth\Pages;

use Filament\Auth\Pages\Concerns\EditsProfile;
use Filament\Facades\Filament;
use Filament\Inertia\Pages\Page;

/**
 * The Inertia driver's `EditProfile`. Its behaviour is in `Filament\Auth\Pages\Concerns\EditsProfile`, shared by both drivers.
 */
class EditProfile extends Page
{
    use EditsProfile;

    protected static bool $isDiscovered = false;

    protected string $view;
}
