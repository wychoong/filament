<?php

namespace Filament\Livewire\Pages;

use Filament\Pages\Concerns\EditsSettings;

/**
 * The Livewire driver's settings page. Its behaviour is in `Filament\Pages\Concerns\EditsSettings`, shared by both
 * drivers. It lives in the settings plugin, whose `Filament\\` namespace covers it.
 */
class SettingsPage extends Page
{
    use EditsSettings;
}

// Defines the older name of this class (`Filament\Pages\SettingsPage`), which type declarations in applications use.
class_exists(\Filament\Pages\SettingsPage::class);
