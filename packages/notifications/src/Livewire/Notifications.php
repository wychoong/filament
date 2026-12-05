<?php

namespace Filament\Notifications\Livewire;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Notifications\Livewire\Notifications` is the Livewire driver's `Filament\Livewire\Notifications\Livewire\Notifications`, under the name existing applications use. Without
 * `filament/livewire` it throws an exception naming the package.
 */
LivewireAliases::alias(Notifications::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class Notifications extends \Filament\Livewire\Notifications\Livewire\Notifications {}
}
