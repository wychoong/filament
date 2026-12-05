<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersDoughnutChartWidget
{
    protected function getType(): string
    {
        return 'doughnut';
    }
}
