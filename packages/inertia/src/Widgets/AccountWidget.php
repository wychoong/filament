<?php

namespace Filament\Inertia\Widgets;

use Filament\Facades\Filament;
use Filament\Widgets\Concerns\RendersAccountWidget;

/**
 * The Inertia driver's `AccountWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersAccountWidget`, shared by both drivers.
 */
class AccountWidget extends Widget
{
    use RendersAccountWidget;

    /**
     * @deprecated Use `$isLazyLoaded` instead.
     */
    protected static bool $isLazy = false;

    protected static ?int $sort = -3;

    /**
     * @var view-string
     */
    protected string $view = 'filament-panels::widgets.account-widget';
}
