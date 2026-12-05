<?php

namespace Filament\Support\Hosts;

use Closure;
use Filament\Support\Hosts\Contracts\HostDriver;
use WeakMap;

/**
 * The driver of a host that no front-end driver drives, such as a plain object in a unit test: every request
 * is a first render, nothing redirects, and request state is kept in memory for as long as its owner lives.
 */
class PlainHostDriver implements HostDriver
{
    /**
     * @var WeakMap<object, array<string, array<string, mixed>>>
     */
    protected WeakMap $requestStore;

    public function __construct()
    {
        $this->requestStore = new WeakMap;
    }

    public function drives(object | string $host): bool
    {
        return true;
    }

    public function make(string $class): object
    {
        return app($class);
    }

    public function triggerMountHooks(object $host): void {}

    public function isUpdateRequest(object $host): bool
    {
        return false;
    }

    public function isUpdateRoute(object $host): bool
    {
        return false;
    }

    public function hasRedirect(object $host): bool
    {
        return false;
    }

    public function hasInRequestStore(object $host, object $owner, string $key, string $index): bool
    {
        return array_key_exists($index, $this->requestStore[$owner][$key] ?? []);
    }

    public function pushToRequestStore(object $host, object $owner, string $key, string $index, mixed $value): void
    {
        $store = $this->requestStore[$owner] ?? [];
        $store[$key][$index] = $value;

        $this->requestStore[$owner] = $store;
    }

    public function renderPartial(object $host, Closure $renderPartials): void {}

    public function skipPartialRender(object $host): void {}

    public function forceRender(object $host): void {}
}
