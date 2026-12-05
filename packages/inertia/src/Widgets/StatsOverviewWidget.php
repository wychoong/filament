<?php

namespace Filament\Inertia\Widgets;

use Filament\Schemas\Contracts\HasSchemas;
use Filament\Widgets\Concerns\RendersStatsOverviewWidget;

/**
 * The Inertia driver's `StatsOverviewWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersStatsOverviewWidget`, shared by both drivers.
 */
class StatsOverviewWidget extends Widget implements HasSchemas
{
    use RendersStatsOverviewWidget;

    protected int | string | array $columnSpan = 'full';

    /**
     * @var view-string
     */
    protected string $view = 'filament-widgets::stats-overview-widget';
}
