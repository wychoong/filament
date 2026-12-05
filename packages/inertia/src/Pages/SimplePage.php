<?php

namespace Filament\Inertia\Pages;

use Filament\Pages\Concerns\RendersSimplePage;

/**
 * The Inertia driver's `SimplePage`. Its behaviour is in `Filament\Pages\Concerns\RendersSimplePage`, shared by both drivers.
 */
abstract class SimplePage extends BasePage
{
    use RendersSimplePage;

    protected string $view = 'filament-panels::pages.simple';

    protected static string $layout = 'filament-panels::components.layout.simple';
}
