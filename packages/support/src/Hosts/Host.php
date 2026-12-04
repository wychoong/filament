<?php

namespace Filament\Support\Hosts;

/*
 * `Host` is the base class of Filament's host components. It is an alias, chosen by `HostResolver`
 * when this file is autoloaded: `LivewireHost` when Livewire is installed, otherwise the Inertia
 * driver's `PlainHost`. User classes extend Filament's pages, never this alias directly, so they
 * are the same whichever driver is installed.
 */
class_alias(HostResolver::getBaseClass(), Host::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    abstract class Host extends LivewireHost {}
}
