<?php

namespace Filament\Inertia\Hosts;

use Closure;
use Filament\Inertia\Component;
use Filament\Support\Hosts\Contracts\HostDriver;
use Filament\Support\Hosts\HostContext;
use Filament\Support\Hosts\PlainHostDriver;

/**
 * Drives `Filament\Inertia\Component`s. Request state is the `HostContext` the Inertia controller gives the
 * component for one request; a component used without one (built outside a request) behaves as a plain host.
 * The whole page is serialised on every response, so partial rendering does nothing.
 */
class InertiaHostDriver implements HostDriver
{
    protected PlainHostDriver $plainDriver;

    public function __construct()
    {
        $this->plainDriver = new PlainHostDriver;
    }

    public function drives(object | string $host): bool
    {
        return is_a($host, Component::class, allow_string: true);
    }

    public function make(string $class): object
    {
        return app($class);
    }

    public function triggerMountHooks(object $host): void {}

    public function isUpdateRequest(object $host): bool
    {
        return $this->getContext($host)?->isUpdateRequest() ?? false;
    }

    /**
     * Every Inertia request is routed to the page's own route, which mounts the page.
     */
    public function isUpdateRoute(object $host): bool
    {
        return false;
    }

    public function hasRedirect(object $host): bool
    {
        return $this->getContext($host)?->hasRedirect() ?? false;
    }

    public function hasInRequestStore(object $host, object $owner, string $key, string $index): bool
    {
        if (! ($context = $this->getContext($host))) {
            return $this->plainDriver->hasInRequestStore($host, $owner, $key, $index);
        }

        return $context->hasInRequestStore($key, $index);
    }

    public function pushToRequestStore(object $host, object $owner, string $key, string $index, mixed $value): void
    {
        if (! ($context = $this->getContext($host))) {
            $this->plainDriver->pushToRequestStore($host, $owner, $key, $index, $value);

            return;
        }

        $context->pushToRequestStore($key, $index, $value);
    }

    public function renderPartial(object $host, Closure $renderPartials): void {}

    public function skipPartialRender(object $host): void {}

    public function forceRender(object $host): void {}

    protected function getContext(object $host): ?HostContext
    {
        return ($host instanceof Component) ? $host->getHostContext() : null;
    }
}
