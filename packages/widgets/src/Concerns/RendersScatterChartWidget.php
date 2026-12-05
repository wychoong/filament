<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersScatterChartWidget
{
    protected function getType(): string
    {
        return 'scatter';
    }
}
