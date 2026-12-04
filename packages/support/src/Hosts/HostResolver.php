<?php

namespace Filament\Support\Hosts;

use LogicException;

/**
 * Chooses the base class of Filament's host components (pages, and later relation managers and widgets).
 *
 * The choice is made once, before the first host class is loaded, so it cannot change during a request.
 * With Livewire installed the base extends `Livewire\Component`, so the Livewire driver works as before
 * and the Inertia driver drives the same object outside the Livewire lifecycle. Without Livewire, the
 * Inertia driver's plain base is used and no `Livewire\` class is loaded.
 *
 * The `FILAMENT_HOST_BASE` environment variable (`livewire` or `plain`) forces a base. It exists so the
 * monorepo can run the Inertia-only test suite in a separate process while Livewire is installed.
 */
class HostResolver
{
    public const LIVEWIRE = 'livewire';

    public const PLAIN = 'plain';

    public const LIVEWIRE_BASE_CLASS = LivewireHost::class;

    public const PLAIN_BASE_CLASS = 'Filament\\Inertia\\Hosts\\PlainHost';

    public const PLAIN_TRAITS_NAMESPACE = 'Filament\\Inertia\\Hosts\\Concerns\\';

    protected static ?string $base = null;

    public static function getBase(): string
    {
        return static::$base ??= static::resolveBase();
    }

    public static function usesLivewireBase(): bool
    {
        return static::getBase() === static::LIVEWIRE;
    }

    public static function getBaseClass(): string
    {
        return static::usesLivewireBase() ? static::LIVEWIRE_BASE_CLASS : static::PLAIN_BASE_CLASS;
    }

    /**
     * @param  string  $name  The basename of the trait, such as `WithPagination`.
     */
    public static function getTraitClass(string $name): string
    {
        return static::usesLivewireBase() ? "Livewire\\{$name}" : static::PLAIN_TRAITS_NAMESPACE . $name;
    }

    protected static function resolveBase(): string
    {
        $forcedBase = $_SERVER['FILAMENT_HOST_BASE'] ?? $_ENV['FILAMENT_HOST_BASE'] ?? getenv('FILAMENT_HOST_BASE') ?: null;

        if (filled($forcedBase)) {
            if (! in_array($forcedBase, [static::LIVEWIRE, static::PLAIN], strict: true)) {
                throw new LogicException("The `FILAMENT_HOST_BASE` environment variable must be `livewire` or `plain`, [{$forcedBase}] given.");
            }

            static::ensureBaseIsInstalled($forcedBase);

            return $forcedBase;
        }

        if (class_exists('Livewire\\Component')) {
            return static::LIVEWIRE;
        }

        static::ensureBaseIsInstalled(static::PLAIN);

        return static::PLAIN;
    }

    protected static function ensureBaseIsInstalled(string $base): void
    {
        if (($base === static::LIVEWIRE) && (! class_exists('Livewire\\Component'))) {
            throw new LogicException('Filament\'s Livewire host was requested, but Livewire is not installed. Install `filament/livewire`, or `filament/inertia` to use the Inertia driver.');
        }

        if (($base === static::PLAIN) && (! class_exists(static::PLAIN_BASE_CLASS))) {
            throw new LogicException('Filament needs a front-end driver. Install `filament/livewire`, `filament/inertia`, or both.');
        }
    }

    /**
     * The value of the `$inertia` closure dependency, wrapped in an array as closure dependency resolvers expect.
     *
     * `$inertia` is the host page while the Inertia driver drives it. While Livewire drives the host, nothing is
     * returned, so the name is unresolvable and Filament's usual rule applies: the parameter's default value,
     * `null` for an optional or nullable parameter, otherwise a `BindingResolutionException`.
     *
     * @return array{0?: object}
     */
    public static function resolveInertiaClosureDependency(mixed $host): array
    {
        if ((! is_object($host)) || (! method_exists($host, 'isDrivenOutsideLivewire')) || (! $host->isDrivenOutsideLivewire())) {
            return [];
        }

        return [$host];
    }
}
