<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\PieChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\PieChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\PieChartWidget` instead.
 */
LivewireAliases::alias(PieChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class PieChartWidget extends \Filament\Livewire\Widgets\PieChartWidget {}
}
