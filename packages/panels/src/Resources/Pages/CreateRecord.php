<?php

namespace Filament\Resources\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\Pages\CreateRecord` is the Livewire driver's `Filament\Livewire\Resources\Pages\CreateRecord`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\Pages\CreateRecord` instead.
 */
LivewireAliases::alias(CreateRecord::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class CreateRecord extends \Filament\Livewire\Resources\Pages\CreateRecord {}
}
