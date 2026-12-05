<?php

namespace Filament\Inertia;

use Filament\Inertia\Exceptions\ViewNotAvailableException;

/**
 * Knows which view names the React front end can render: the built-in ones, listed in
 * `dist/react/components.json` when the bundle is built, and the ones an application registers here
 * for its own components.
 *
 * In tests, a page that would render a view with no front-end component throws, so a missing component
 * is found by the test suite rather than shown as a placeholder. Applications that register components
 * only in JavaScript can turn the check off with `ComponentRegistry::checkViews(false)`.
 */
class ComponentRegistry
{
    /**
     * @var array{components: array<string>, pages: array<string>} | null
     */
    protected static ?array $builtIns = null;

    /**
     * @var array<string, true>
     */
    protected static array $components = [];

    /**
     * @var array<string, true>
     */
    protected static array $pages = [];

    protected static ?bool $shouldCheckViews = null;

    /**
     * @param  array<string>  $views
     */
    public static function registerComponents(array $views): void
    {
        foreach ($views as $view) {
            static::$components[$view] = true;
        }
    }

    /**
     * @param  array<string>  $views
     */
    public static function registerPages(array $views): void
    {
        foreach ($views as $view) {
            static::$pages[$view] = true;
        }
    }

    /**
     * Whether unknown views throw. By default, only when running unit tests.
     */
    public static function checkViews(?bool $condition = true): void
    {
        static::$shouldCheckViews = $condition;
    }

    public static function shouldCheckViews(): bool
    {
        return static::$shouldCheckViews ?? app()->runningUnitTests();
    }

    public static function hasComponent(string $view): bool
    {
        return isset(static::$components[$view]) || in_array($view, static::getBuiltIns()['components'], strict: true);
    }

    public static function hasPage(string $view): bool
    {
        return isset(static::$pages[$view]) || in_array($view, static::getBuiltIns()['pages'], strict: true);
    }

    /**
     * Throws for the first component of a serialised page whose view has no front-end component: schema
     * components (nodes with `props` and `statePath`), actions, action groups and table columns (nodes of that `kind`).
     *
     * @param  array<mixed>  $node
     */
    public static function ensureViewsAreAvailable(array $node, ?string $pageView = null): void
    {
        if (! static::shouldCheckViews()) {
            return;
        }

        if (filled($pageView) && (! static::hasPage($pageView))) {
            throw new ViewNotAvailableException($pageView, isPage: true);
        }

        static::checkNode($node);
    }

    /**
     * @param  array<mixed>  $node
     */
    protected static function checkNode(array $node): void
    {
        $isComponent = is_string($node['type'] ?? null) && (
            in_array($node['kind'] ?? null, ['action', 'group', 'column'], strict: true) ||
            (array_key_exists('props', $node) && array_key_exists('statePath', $node))
        );

        if ($isComponent && (! static::hasComponent($node['type']))) {
            throw new ViewNotAvailableException($node['type']);
        }

        foreach ($node as $value) {
            if (is_array($value)) {
                static::checkNode($value);
            }
        }
    }

    /**
     * @return array{components: array<string>, pages: array<string>}
     */
    protected static function getBuiltIns(): array
    {
        if (static::$builtIns !== null) {
            return static::$builtIns;
        }

        $path = __DIR__ . '/../dist/react/components.json';

        $builtIns = file_exists($path) ? json_decode((string) file_get_contents($path), associative: true) : [];

        return static::$builtIns = [
            'components' => $builtIns['components'] ?? [],
            'pages' => $builtIns['pages'] ?? [],
        ];
    }

    public static function flush(): void
    {
        static::$components = [];
        static::$pages = [];
        static::$shouldCheckViews = null;
    }
}
