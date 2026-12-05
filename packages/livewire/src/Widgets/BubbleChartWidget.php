<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersBubbleChartWidget;

/**
 * The Livewire driver's `BubbleChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersBubbleChartWidget`, shared by both drivers.
 */
class BubbleChartWidget extends ChartWidget
{
    use RendersBubbleChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\BubbleChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\BubbleChartWidget::class);
