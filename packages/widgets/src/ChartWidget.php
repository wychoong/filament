<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\ChartWidget` is the Livewire driver's `Filament\Livewire\Widgets\ChartWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\ChartWidget` instead.
 */
LivewireAliases::alias(ChartWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class ChartWidget extends \Filament\Livewire\Widgets\ChartWidget {}
}
