<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersRadarChartWidget
{
    protected function getType(): string
    {
        return 'radar';
    }
}
