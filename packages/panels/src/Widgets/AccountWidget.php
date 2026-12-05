<?php

namespace Filament\Widgets;

use Filament\Support\Drivers\LivewireAliases;

/*
 * `Filament\Widgets\AccountWidget` is the Livewire driver's `Filament\Livewire\Widgets\AccountWidget`, under the name existing applications
 * use. Without `filament/livewire` it throws an exception naming the package. A page served by the
 * Inertia driver extends `Filament\Inertia\Widgets\AccountWidget` instead.
 */
LivewireAliases::alias(AccountWidget::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class AccountWidget extends \Filament\Livewire\Widgets\AccountWidget {}
}
