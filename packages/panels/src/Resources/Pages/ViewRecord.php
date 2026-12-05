<?php

namespace Filament\Resources\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\Pages\ViewRecord` is the Livewire driver's `Filament\Livewire\Resources\Pages\ViewRecord`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\Pages\ViewRecord` instead.
 */
LivewireAliases::alias(ViewRecord::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class ViewRecord extends \Filament\Livewire\Resources\Pages\ViewRecord {}
}
