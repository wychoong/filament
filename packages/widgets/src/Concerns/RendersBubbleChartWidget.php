<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersBubbleChartWidget
{
    protected function getType(): string
    {
        return 'bubble';
    }
}
