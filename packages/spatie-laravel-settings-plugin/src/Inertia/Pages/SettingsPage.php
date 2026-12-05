<?php

namespace Filament\Inertia\Pages;

use Filament\Pages\Concerns\EditsSettings;

/**
 * The Inertia driver's settings page. Its behaviour is in `Filament\Pages\Concerns\EditsSettings`, shared by both
 * drivers. It lives in the settings plugin, whose `Filament\\` namespace covers it.
 */
class SettingsPage extends Page
{
    use EditsSettings;
}
