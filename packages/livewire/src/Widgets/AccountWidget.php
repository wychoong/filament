<?php

namespace Filament\Livewire\Widgets;

use Filament\Facades\Filament;
use Filament\Widgets\Concerns\RendersAccountWidget;

/**
 * The Livewire driver's `AccountWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersAccountWidget`, shared by both drivers.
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

// Defines the older name of this class (`Filament\Widgets\AccountWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\AccountWidget::class);
