<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersLineChartWidget
{
    protected function getType(): string
    {
        return 'line';
    }
}
