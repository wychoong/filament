<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\FilamentInfoWidget` is the Livewire driver's `Filament\Livewire\Widgets\FilamentInfoWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\FilamentInfoWidget` instead.
 */
LivewireAliases::alias(FilamentInfoWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class FilamentInfoWidget extends \Filament\Livewire\Widgets\FilamentInfoWidget {}
}
