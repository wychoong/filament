<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersPolarAreaChartWidget;

/**
 * The Livewire driver's `PolarAreaChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersPolarAreaChartWidget`, shared by both drivers.
 */
class PolarAreaChartWidget extends ChartWidget
{
    use RendersPolarAreaChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\PolarAreaChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\PolarAreaChartWidget::class);
