<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\ScatterChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\ScatterChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\ScatterChartWidget` instead.
 */
LivewireAliases::alias(ScatterChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class ScatterChartWidget extends \Filament\Livewire\Widgets\ScatterChartWidget {}
}
