<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersDoughnutChartWidget;

/**
 * The Livewire driver's `DoughnutChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersDoughnutChartWidget`, shared by both drivers.
 */
class DoughnutChartWidget extends ChartWidget
{
    use RendersDoughnutChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\DoughnutChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\DoughnutChartWidget::class);
