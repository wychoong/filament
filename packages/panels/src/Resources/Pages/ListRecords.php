<?php

namespace Filament\Resources\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\Pages\ListRecords` is the Livewire driver's `Filament\Livewire\Resources\Pages\ListRecords`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\Pages\ListRecords` instead.
 */
LivewireAliases::alias(ListRecords::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class ListRecords extends \Filament\Livewire\Resources\Pages\ListRecords {}
}
