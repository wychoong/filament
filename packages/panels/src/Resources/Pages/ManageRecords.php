<?php

namespace Filament\Resources\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\Pages\ManageRecords` is the Livewire driver's `Filament\Livewire\Resources\Pages\ManageRecords`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\Pages\ManageRecords` instead.
 */
LivewireAliases::alias(ManageRecords::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class ManageRecords extends \Filament\Livewire\Resources\Pages\ManageRecords {}
}
