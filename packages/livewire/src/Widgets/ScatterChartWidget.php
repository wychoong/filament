<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersScatterChartWidget;

/**
 * The Livewire driver's `ScatterChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersScatterChartWidget`, shared by both drivers.
 */
class ScatterChartWidget extends ChartWidget
{
    use RendersScatterChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\ScatterChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\ScatterChartWidget::class);
