<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\PolarAreaChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\PolarAreaChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\PolarAreaChartWidget` instead.
 */
LivewireAliases::alias(PolarAreaChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class PolarAreaChartWidget extends \Filament\Livewire\Widgets\PolarAreaChartWidget {}
}
