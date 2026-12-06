<?php

namespace Filament\Inertia;

use Filament\Enums\FrontendFramework;
use Filament\Inertia\Exceptions\ViewNotAvailableException;

/**
 * Knows which view names each front end (React, Vue) can render: the built-in ones, listed in
 * `dist/{framework}/components.json` when the bundle is built, and the ones an application registers here
 * for its own components. A page is checked against the front end of its panel.
 *
 * In tests, a page that would render a view with no front-end component throws, so a missing component
 * is found by the test suite rather than shown as a placeholder. Applications that register components
 * only in JavaScript can turn the check off with `ComponentRegistry::checkViews(false)`.
 */
class ComponentRegistry
{
    /**
     * @var array<string, array{components: array<string>, pages: array<string>}>
     */
    protected static array $builtIns = [];

    /**
     * Views registered for every front end, or (keyed by the framework) for one.
     *
     * @var array<string, array<string, true>>
     */
    protected static array $components = [];

    /**
     * @var array<string, array<string, true>>
     */
    protected static array $pages = [];

    protected static ?bool $shouldCheckViews = null;

    /**
     * Tells the server the application registered components for these views in JavaScript: for every front end, or
     * only for the given one (an application with a React and a Vue panel registers each in its own bundle).
     *
     * @param  array<string>  $views
     */
    public static function registerComponents(array $views, ?FrontendFramework $framework = null): void
    {
        foreach ($views as $view) {
            static::$components[$framework->value ?? '*'][$view] = true;
        }
    }

    /**
     * @param  array<string>  $views
     */
    public static function registerPages(array $views, ?FrontendFramework $framework = null): void
    {
        foreach ($views as $view) {
            static::$pages[$framework->value ?? '*'][$view] = true;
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

    public static function hasComponent(string $view, ?FrontendFramework $framework = null): bool
    {
        $framework ??= FrontendBundle::current();

        return isset(static::$components['*'][$view])
            || isset(static::$components[$framework->value][$view])
            || in_array($view, static::getBuiltIns($framework)['components'], strict: true);
    }

    public static function hasPage(string $view, ?FrontendFramework $framework = null): bool
    {
        $framework ??= FrontendBundle::current();

        return isset(static::$pages['*'][$view])
            || isset(static::$pages[$framework->value][$view])
            || in_array($view, static::getBuiltIns($framework)['pages'], strict: true);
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

        $framework = FrontendBundle::current();

        if (filled($pageView) && (! static::hasPage($pageView, $framework))) {
            throw new ViewNotAvailableException($pageView, isPage: true, framework: $framework);
        }

        static::checkNode($node, $framework);
    }

    /**
     * @param  array<mixed>  $node
     */
    protected static function checkNode(array $node, FrontendFramework $framework): void
    {
        $isComponent = is_string($node['type'] ?? null) && (
            in_array($node['kind'] ?? null, ['action', 'group', 'column'], strict: true) ||
            (array_key_exists('props', $node) && array_key_exists('statePath', $node))
        );

        if ($isComponent && (! static::hasComponent($node['type'], $framework))) {
            throw new ViewNotAvailableException($node['type'], framework: $framework);
        }

        foreach ($node as $value) {
            if (is_array($value)) {
                static::checkNode($value, $framework);
            }
        }
    }

    /**
     * @return array{components: array<string>, pages: array<string>}
     */
    protected static function getBuiltIns(FrontendFramework $framework): array
    {
        if (isset(static::$builtIns[$framework->value])) {
            return static::$builtIns[$framework->value];
        }

        $path = FrontendBundle::getDistPath($framework) . '/components.json';

        $builtIns = file_exists($path) ? json_decode((string) file_get_contents($path), associative: true) : [];

        return static::$builtIns[$framework->value] = [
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
