<?php

namespace Filament\Resources\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\Pages\ManageRelatedRecords` is the Livewire driver's `Filament\Livewire\Resources\Pages\ManageRelatedRecords`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\Pages\ManageRelatedRecords` instead.
 */
LivewireAliases::alias(ManageRelatedRecords::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class ManageRelatedRecords extends \Filament\Livewire\Resources\Pages\ManageRelatedRecords {}
}
