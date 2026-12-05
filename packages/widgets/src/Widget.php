<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\Widget` is the Livewire driver's `Filament\Livewire\Widgets\Widget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\Widget` instead.
 */
LivewireAliases::alias(Widget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class Widget extends \Filament\Livewire\Widgets\Widget {}
}
