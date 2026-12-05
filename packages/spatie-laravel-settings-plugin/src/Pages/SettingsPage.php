<?php

namespace Filament\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\SettingsPage` is the Livewire driver's `Filament\Livewire\Pages\SettingsPage`, under the name
 * existing applications use. Without `filament/livewire` it throws an exception naming the package. A settings
 * page served by the Inertia driver extends `Filament\Inertia\Pages\SettingsPage` instead.
 */
LivewireAliases::alias(SettingsPage::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class SettingsPage extends \Filament\Livewire\Pages\SettingsPage {}
}
