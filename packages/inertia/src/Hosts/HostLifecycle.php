<?php

namespace Filament\Inertia\Hosts;

use Filament\Support\Hosts\HostContext;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use LogicException;

/**
 * Builds a host component (a page) for one Inertia request, outside the Livewire lifecycle.
 *
 * It runs the same lifecycle hooks, in the same order, as Livewire does when it mounts a component:
 * `boot`, `initialize`, `mount`, `booted`, each on the class and on every trait. The host only needs
 * the driver-neutral contract in `InteractsWithHostContext`, which both host bases satisfy, so the
 * same code drives a page whether its base extends `Livewire\Component` or is the plain host.
 */
class HostLifecycle
{
    /**
     * @var array<class-string, array<string>>
     */
    protected static array $traitCache = [];

    /**
     * The host mounted for this request, which also hosts the actions of the panel's layout (the user
     * menu's items), as the topbar component does in a Livewire panel.
     */
    protected ?object $host = null;

    /**
     * Builds a host for this request. An embedded host (a relation manager or a widget on the page) does not
     * replace the page as the request's host, and reads its query string state under a prefix, so two tables
     * on one page do not share their search, sort, filters and page.
     *
     * @param  class-string  $class
     * @param  array<string, mixed>  $parameters
     * @param  array<string, mixed>  $properties
     * @param  ?Request  $queryString  where the host's query string state is read from, when not the request's own URL
     *                                 (a table select's table, whose state the browser sends in the request body)
     */
    public function mount(string $class, array $parameters = [], bool $isEmbedded = false, string $queryStringPrefix = '', array $properties = [], ?Request $queryString = null): object
    {
        $host = app($class);

        if (! method_exists($host, 'setHostContext')) {
            throw new LogicException("[{$class}] cannot be served by the Inertia driver, because it does not extend one of Filament's host classes, such as `Filament\\Pages\\Page`.");
        }

        $host->setHostContext(new HostContext(Str::random(20)));

        if (! $isEmbedded) {
            $this->host = $host;
        }

        // Properties an embedding page passes, as Livewire fills a nested component's properties.
        foreach ($properties as $property => $value) {
            $host->{$property} = $value;
        }

        $this->callHook($host, 'boot');
        $this->callTraitHook($host, 'boot');

        $this->callTraitHook($host, 'initialize');

        // As Livewire initialises `#[Url]` properties, before the `mount` hooks read them.
        app(QueryStringState::class)->apply($host, $queryString ?? request(), $queryStringPrefix);

        $this->callHook($host, 'mount', $parameters);
        $this->callTraitHook($host, 'mount', $parameters);

        $this->callHook($host, 'booted');
        $this->callTraitHook($host, 'booted');

        return $host;
    }

    public function getHost(): ?object
    {
        return $this->host;
    }

    /**
     * @param  array<string, mixed>  $parameters
     */
    protected function callHook(object $host, string $name, array $parameters = []): void
    {
        if (! method_exists($host, $name)) {
            return;
        }

        app()->call([$host, $name], $parameters);
    }

    /**
     * Livewire's own traits (such as `WithPagination`) are skipped, so no Livewire hook runs.
     *
     * @param  array<string, mixed>  $parameters
     */
    protected function callTraitHook(object $host, string $name, array $parameters = []): void
    {
        foreach ($this->getTraits($host) as $trait) {
            if (str_starts_with($trait, 'Livewire\\')) {
                continue;
            }

            $this->callHook($host, $name . class_basename($trait), $parameters);
        }
    }

    /**
     * @return array<string>
     */
    protected function getTraits(object $host): array
    {
        return static::$traitCache[$host::class] ??= array_values(class_uses_recursive($host));
    }
}
