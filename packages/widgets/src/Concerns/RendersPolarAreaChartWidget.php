<?php

namespace Filament\Widgets\Concerns;

/**
 * @deprecated Extend `ChartWidget` instead and define the `getType()` method.
 */
trait RendersPolarAreaChartWidget
{
    protected function getType(): string
    {
        return 'polarArea';
    }
}
