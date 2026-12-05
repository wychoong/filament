<?php

namespace Filament\Livewire\Widgets;

use Filament\Schemas\Contracts\HasSchemas;
use Filament\Widgets\Concerns\RendersStatsOverviewWidget;

/**
 * The Livewire driver's `StatsOverviewWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersStatsOverviewWidget`, shared by both drivers.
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

// Defines the older name of this class (`Filament\Widgets\StatsOverviewWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\StatsOverviewWidget::class);
