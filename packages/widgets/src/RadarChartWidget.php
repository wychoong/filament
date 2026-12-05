<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\RadarChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\RadarChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\RadarChartWidget` instead.
 */
LivewireAliases::alias(RadarChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class RadarChartWidget extends \Filament\Livewire\Widgets\RadarChartWidget {}
}
