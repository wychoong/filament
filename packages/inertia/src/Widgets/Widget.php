<?php

namespace Filament\Inertia\Widgets;

use Filament\Inertia\Component;
use Filament\Widgets\Concerns\RendersWidget;

/**
 * The Inertia driver's `Widget`. Its behaviour is in `Filament\Widgets\Concerns\RendersWidget`, shared by both drivers.
 */
abstract class Widget extends Component
{
    use RendersWidget;
}
