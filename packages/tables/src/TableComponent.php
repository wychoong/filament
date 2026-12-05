<?php

namespace Filament\Tables;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Tables\TableComponent` is the Livewire driver's `Filament\Livewire\Tables\TableComponent`, under the name existing applications use. Without
 * `filament/livewire` it throws an exception naming the package.
 */
LivewireAliases::alias(TableComponent::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class TableComponent extends \Filament\Livewire\Tables\TableComponent {}
}
