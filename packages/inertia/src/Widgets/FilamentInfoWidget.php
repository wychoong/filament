<?php

namespace Filament\Inertia\Widgets;

use Filament\Widgets\Concerns\RendersFilamentInfoWidget;

/**
 * The Inertia driver's `FilamentInfoWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersFilamentInfoWidget`, shared by both drivers.
 */
class FilamentInfoWidget extends Widget
{
    use RendersFilamentInfoWidget;

    /**
     * @deprecated Use `$isLazyLoaded` instead.
     */
    protected static bool $isLazy = false;

    protected static ?int $sort = -2;

    /**
     * @var view-string
     */
    protected string $view = 'filament-panels::widgets.filament-info-widget';
}
