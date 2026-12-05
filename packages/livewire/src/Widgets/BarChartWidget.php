<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersBarChartWidget;

/**
 * The Livewire driver's `BarChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersBarChartWidget`, shared by both drivers.
 */
class BarChartWidget extends ChartWidget
{
    use RendersBarChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\BarChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\BarChartWidget::class);
