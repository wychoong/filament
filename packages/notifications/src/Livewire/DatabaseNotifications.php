<?php

namespace Filament\Notifications\Livewire;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Notifications\Livewire\DatabaseNotifications` is the Livewire driver's `Filament\Livewire\Notifications\Livewire\DatabaseNotifications`, under the name existing applications use. Without
 * `filament/livewire` it throws an exception naming the package.
 */
LivewireAliases::alias(DatabaseNotifications::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class DatabaseNotifications extends \Filament\Livewire\Notifications\Livewire\DatabaseNotifications {}
}
