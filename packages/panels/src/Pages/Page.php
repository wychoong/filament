<?php

namespace Filament\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Pages\Page` is the Livewire driver's `Filament\Livewire\Pages\Page`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Pages\Page` instead.
 */
LivewireAliases::alias(Page::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class Page extends \Filament\Livewire\Pages\Page {}
}
