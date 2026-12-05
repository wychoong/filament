<?php

namespace Filament\Support\Hosts\Contracts;

use Closure;

/**
 * What Filament's shared traits (schemas, forms, tables, actions, pages) need from the front-end driver that
 * drives a host component (a page, relation manager, widget, or an application component using those traits).
 *
 * `filament/livewire` implements it for every `Livewire\Component`, so application Livewire components that use
 * `InteractsWithForms`, `InteractsWithTable` or `InteractsWithActions` get the Livewire behaviour with no change;
 * `filament/inertia` implements it for `Filament\Inertia\Component`. Drivers are registered with
 * `Filament\Support\Hosts\Hosts::registerDriver()`, and shared code reaches the driver of a host with
 * `Hosts::for($host)`.
 */
interface HostDriver
{
    /**
     * Whether this driver drives the given component (an object, or a class name).
     */
    public function drives(object | string $host): bool;

    /**
     * Creates a component of the given class, ready to have its properties set, as the driver does
     * before it mounts a component.
     *
     * @param  class-string  $class
     */
    public function make(string $class): object;

    /**
     * Runs the driver's own hooks for mounting a component made with `make()`, without calling its `mount()` method.
     */
    public function triggerMountHooks(object $host): void;

    /**
     * Whether the current request updates a component that is already on screen (a Livewire update request, an
     * Inertia submit, action or schema refresh), so state from before the request is known.
     */
    public function isUpdateRequest(object $host): bool;

    /**
     * Whether the current request was routed to the driver's update endpoint rather than to the page's own route,
     * so the component is restored rather than mounted (a Livewire update request). Always `false` for a driver that
     * mounts the page on every request.
     */
    public function isUpdateRoute(object $host): bool;

    /**
     * Whether the component asked for a redirect during this request.
     */
    public function hasRedirect(object $host): bool;

    /**
     * Whether a value is kept under `$key` and `$index` for `$owner` (the host, or an object belonging to it, such as
     * a schema component) for the rest of the request.
     */
    public function hasInRequestStore(object $host, object $owner, string $key, string $index): bool;

    public function pushToRequestStore(object $host, object $owner, string $key, string $index, mixed $value): void;

    /**
     * Renders only part of the component in response to this request, from the given callback returning the
     * rendered partials keyed by their identifiers. Drivers that re-render the whole component ignore it.
     *
     * @param  Closure(): array<string, mixed>  $renderPartials
     */
    public function renderPartial(object $host, Closure $renderPartials): void;

    /**
     * Skips rendering the component in response to this request, unless something else asks for it.
     */
    public function skipPartialRender(object $host): void;

    /**
     * Renders the whole component in response to this request, even if part of it was asked to render alone.
     */
    public function forceRender(object $host): void;
}
