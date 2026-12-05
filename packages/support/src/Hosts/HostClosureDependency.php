<?php

namespace Filament\Support\Hosts;

/**
 * The host component (the page, widget or relation manager, or a Livewire component) that closures can
 * inject by name, each value wrapped in an array as closure dependency resolvers expect. Filament's own code
 * reaches it with `getHost()`.
 *
 * - `$host` is the host under either driver: use it in closures shared by both.
 * - `$livewire` is the host while Livewire drives it. Under the Inertia driver nothing is returned, so
 *   the name is unresolvable and Filament's usual rule applies: the parameter's default value, `null`
 *   for an optional or nullable parameter, otherwise a `BindingResolutionException`.
 * - `$inertia` is the host while the Inertia driver drives it, and unresolvable otherwise.
 */
class HostClosureDependency
{
    /**
     * @return array{0: mixed}
     */
    public static function host(mixed $host): array
    {
        return [$host];
    }

    /**
     * @return array{0?: mixed}
     */
    public static function livewire(mixed $host): array
    {
        return static::isDrivenByInertia($host) ? [] : [$host];
    }

    /**
     * @return array{0?: object}
     */
    public static function inertia(mixed $host): array
    {
        return static::isDrivenByInertia($host) ? [$host] : [];
    }

    protected static function isDrivenByInertia(mixed $host): bool
    {
        return is_object($host) && method_exists($host, 'isDrivenOutsideLivewire') && $host->isDrivenOutsideLivewire();
    }
}
