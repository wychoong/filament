<?php

namespace Filament\Livewire\Widgets;

use Filament\Schemas\Contracts\HasSchemas;
use Filament\Widgets\Concerns\RendersChartWidget;
use Illuminate\Contracts\View\View;

/**
 * The Livewire driver's `ChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersChartWidget`, shared by both drivers.
 */
abstract class ChartWidget extends Widget implements HasSchemas
{
    use RendersChartWidget;

    /**
     * @var view-string
     */
    protected string $view = 'filament-widgets::chart-widget';
}

// Defines the older name of this class (`Filament\Widgets\ChartWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\ChartWidget::class);
