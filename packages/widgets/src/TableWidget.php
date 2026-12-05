<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\TableWidget` is the Livewire driver's `Filament\Livewire\Widgets\TableWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\TableWidget` instead.
 */
LivewireAliases::alias(TableWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class TableWidget extends \Filament\Livewire\Widgets\TableWidget {}
}
