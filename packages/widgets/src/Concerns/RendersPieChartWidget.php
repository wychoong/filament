<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersPieChartWidget
{
    protected function getType(): string
    {
        return 'pie';
    }
}
