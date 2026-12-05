<?php

namespace Filament\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\SimplePage` is the Livewire driver's `Filament\Livewire\Pages\SimplePage`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Pages\SimplePage` instead.
 */
LivewireAliases::alias(SimplePage::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class SimplePage extends \Filament\Livewire\Pages\SimplePage {}
}
