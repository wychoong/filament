<?php

namespace Filament\Resources\RelationManagers;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\RelationManagers\RelationManager` is the Livewire driver's `Filament\Livewire\Resources\RelationManagers\RelationManager`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\RelationManagers\RelationManager` instead.
 */
LivewireAliases::alias(RelationManager::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class RelationManager extends \Filament\Livewire\Resources\RelationManagers\RelationManager {}
}
