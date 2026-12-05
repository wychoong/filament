<?php

namespace Filament\Livewire\Hosts;

use Closure;
use Filament\Livewire\Partials\PartialsComponentHook;
use Filament\Support\Hosts\Contracts\HostDriver;
use Livewire\Component;
use Livewire\Livewire;
use Livewire\Mechanisms\HandleRequests\HandleRequests;

use function Livewire\store;
use function Livewire\trigger;

/**
 * Drives every `Livewire\Component`: Filament's Livewire pages, relation managers and widgets, and application
 * Livewire components that use Filament's traits. Each method is what the shared traits called before they were
 * made driver-neutral.
 */
class LivewireHostDriver implements HostDriver
{
    public function drives(object | string $host): bool
    {
        return is_a($host, Component::class, allow_string: true);
    }

    public function make(string $class): object
    {
        return app('livewire')->new($class);
    }

    public function triggerMountHooks(object $host): void
    {
        trigger('mount', $host, [], null, null, []);
    }

    public function isUpdateRequest(object $host): bool
    {
        return Livewire::isLivewireRequest();
    }

    public function isUpdateRoute(object $host): bool
    {
        return app(HandleRequests::class)->isLivewireRoute();
    }

    public function hasRedirect(object $host): bool
    {
        return store($host)->has('redirect');
    }

    public function hasInRequestStore(object $host, object $owner, string $key, string $index): bool
    {
        return store($owner)->has($key, iKey: $index);
    }

    public function pushToRequestStore(object $host, object $owner, string $key, string $index, mixed $value): void
    {
        store($owner)->push($key, value: $value, iKey: $index);
    }

    public function renderPartial(object $host, Closure $renderPartials): void
    {
        /** @var Component $host */
        app(PartialsComponentHook::class)->renderPartial($host, $renderPartials);
    }

    public function skipPartialRender(object $host): void
    {
        /** @var Component $host */
        app(PartialsComponentHook::class)->skipPartialRender($host);
    }

    public function forceRender(object $host): void
    {
        /** @var Component $host */
        app(PartialsComponentHook::class)->forceRender($host);
    }
}
