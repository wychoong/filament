<?php

namespace Filament\Livewire\Widgets;

use Filament\Widgets\Concerns\RendersRadarChartWidget;

/**
 * The Livewire driver's `RadarChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersRadarChartWidget`, shared by both drivers.
 */
class RadarChartWidget extends ChartWidget
{
    use RendersRadarChartWidget;
}

// Defines the older name of this class (`Filament\Widgets\RadarChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\RadarChartWidget::class);
