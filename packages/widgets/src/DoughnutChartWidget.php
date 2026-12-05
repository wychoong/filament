<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\DoughnutChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\DoughnutChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\DoughnutChartWidget` instead.
 */
LivewireAliases::alias(DoughnutChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class DoughnutChartWidget extends \Filament\Livewire\Widgets\DoughnutChartWidget {}
}
