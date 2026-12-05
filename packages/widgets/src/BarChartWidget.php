<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\BarChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\BarChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\BarChartWidget` instead.
 */
LivewireAliases::alias(BarChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class BarChartWidget extends \Filament\Livewire\Widgets\BarChartWidget {}
}
