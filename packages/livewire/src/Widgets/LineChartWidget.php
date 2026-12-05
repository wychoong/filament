<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersLineChartWidget;

/**
 * The Livewire driver's `LineChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersLineChartWidget`, shared by both drivers.
 */
class LineChartWidget extends ChartWidget
{
    use RendersLineChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\LineChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\LineChartWidget::class);
