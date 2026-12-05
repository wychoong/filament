<?php

namespace Filament\Inertia\Resources\Pages;

use Filament\Facades\Filament;
use Filament\Resources\Pages\Concerns\RendersResourcePage;

/**
 * The Inertia driver's `Page`. Its behaviour is in `Filament\Resources\Pages\Concerns\RendersResourcePage`, shared by both drivers.
 */
abstract class Page extends \Filament\Inertia\Pages\Page
{
    use RendersResourcePage;

    protected static bool $isDiscovered = false;
}
