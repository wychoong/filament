<?php

namespace Filament\Support\Hosts\Concerns;

/*
 * Resolves to `Livewire\WithFileUploads` when Livewire is installed, and to the Inertia driver's plain trait otherwise.
 * Filament's shared table and schema traits use it, and so do application Livewire components that use them,
 * so it cannot move into one driver's classes without breaking those components.
 */
class_alias(
    trait_exists('Livewire\WithFileUploads') ? 'Livewire\WithFileUploads' : 'Filament\Inertia\Hosts\Concerns\WithFileUploads',
    WithFileUploads::class,
);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    trait WithFileUploads
    {
        use \Livewire\WithFileUploads;
    }
}
