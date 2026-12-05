<?php

namespace Filament\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\BasePage` is the Livewire driver's `Filament\Livewire\Pages\BasePage`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Pages\BasePage` instead.
 */
LivewireAliases::alias(BasePage::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class BasePage extends \Filament\Livewire\Pages\BasePage {}
}
