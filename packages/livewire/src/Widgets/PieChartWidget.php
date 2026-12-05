<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersPieChartWidget;

/**
 * The Livewire driver's `PieChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersPieChartWidget`, shared by both drivers.
 */
class PieChartWidget extends ChartWidget
{
    use RendersPieChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\PieChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\PieChartWidget::class);
