<?php

namespace Filament\Resources\Pages;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Resources\Pages\EditRecord` is the Livewire driver's `Filament\Livewire\Resources\Pages\EditRecord`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Resources\Pages\EditRecord` instead.
 */
LivewireAliases::alias(EditRecord::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class EditRecord extends \Filament\Livewire\Resources\Pages\EditRecord {}
}
