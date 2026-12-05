<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\BubbleChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\BubbleChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\BubbleChartWidget` instead.
 */
LivewireAliases::alias(BubbleChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class BubbleChartWidget extends \Filament\Livewire\Widgets\BubbleChartWidget {}
}
