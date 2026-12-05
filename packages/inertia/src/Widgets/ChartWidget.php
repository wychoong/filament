<?php

namespace Filament\Inertia\Widgets;

use Filament\Schemas\Contracts\HasSchemas;
use Filament\Widgets\Concerns\RendersChartWidget;
use Illuminate\Contracts\View\View;

/**
 * The Inertia driver's `ChartWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersChartWidget`, shared by both drivers.
 */
abstract class ChartWidget extends Widget implements HasSchemas
{
    use RendersChartWidget;

    /**
     * @var view-string
     */
    protected string $view = 'filament-widgets::chart-widget';
}
