<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\StatsOverviewWidget` is the Livewire driver's `Filament\Livewire\Widgets\StatsOverviewWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\StatsOverviewWidget` instead.
 */
LivewireAliases::alias(StatsOverviewWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class StatsOverviewWidget extends \Filament\Livewire\Widgets\StatsOverviewWidget {}
}
