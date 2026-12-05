<?php

namespace Filament\Inertia\Auth\Pages;

use Filament\Auth\Pages\Concerns\RegistersUsers;
use Filament\Inertia\Pages\SimplePage;

/**
 * The Inertia driver's `Register`. Its behaviour is in `Filament\Auth\Pages\Concerns\RegistersUsers`, shared by both drivers.
 */
class Register extends SimplePage
{
    use RegistersUsers;
}
