<?php

namespace Filament\Inertia\Pages;

use Filament\Facades\Filament;
use Filament\Pages\Concerns\RendersPage;

/**
 * The Inertia driver's `Page`. Its behaviour is in `Filament\Pages\Concerns\RendersPage`, shared by both drivers.
 */
abstract class Page extends BasePage
{
    use RendersPage;

    protected static string $layout;

    protected string $view = 'filament-panels::pages.page';
}
