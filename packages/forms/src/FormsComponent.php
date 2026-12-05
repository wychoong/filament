<?php

namespace Filament\Forms;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Forms\FormsComponent` is the Livewire driver's `Filament\Livewire\Forms\FormsComponent`, under the name existing applications use. Without
 * `filament/livewire` it throws an exception naming the package.
 */
LivewireAliases::alias(FormsComponent::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class FormsComponent extends \Filament\Livewire\Forms\FormsComponent {}
}
