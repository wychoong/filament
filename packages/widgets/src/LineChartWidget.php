<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\LineChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\LineChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\LineChartWidget` instead.
 */
LivewireAliases::alias(LineChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class LineChartWidget extends \Filament\Livewire\Widgets\LineChartWidget {}
}
