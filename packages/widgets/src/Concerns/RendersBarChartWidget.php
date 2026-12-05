<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersBarChartWidget
{
    protected function getType(): string
    {
        return 'bar';
    }
}
