<?php

namespace Filament\Inertia;

use Filament\Enums\FrontendFramework;
use LogicException;

/**
 * The prebuilt bundle of each front end the Inertia driver serves: where it is built (`dist/{framework}`), the asset
 * that loads it, and the manifest of the view names it registers. This is the only place the driver's PHP knows
 * which front end a panel uses; everything a page sends is the same for every front end.
 */
class FrontendBundle
{
    /**
     * @var array<FrontendFramework>
     */
    public const FRAMEWORKS = [FrontendFramework::React, FrontendFramework::Vue];

    /**
     * The front end of the current panel, or React when there is none (as when only `filament/inertia` is installed).
     */
    public static function current(): FrontendFramework
    {
        $framework = filament()->getCurrentOrDefaultPanel()?->getFrontendFramework();

        return in_array($framework, static::FRAMEWORKS, strict: true) ? $framework : FrontendFramework::React;
    }

    public static function getDistPath(FrontendFramework $framework): string
    {
        static::ensureIsServed($framework);

        return __DIR__ . "/../dist/{$framework->value}";
    }

    /**
     * The id under `filament/inertia` that the entry module is registered and published as. React's predates the Vue
     * bundle (`react`, published as `js/filament/inertia/react.js`); Vue's sits in its own directory with its chunks
     * (`vue/app`, published as `js/filament/inertia/vue/app.js`, chunks in `vue/chunks/`).
     */
    public static function getEntryAssetId(FrontendFramework $framework): string
    {
        static::ensureIsServed($framework);

        return match ($framework) {
            FrontendFramework::React => 'react',
            default => "{$framework->value}/app",
        };
    }

    /**
     * The id prefix of the chunks the entry imports with relative paths, so they are published beside it.
     */
    public static function getChunkAssetIdPrefix(FrontendFramework $framework): string
    {
        static::ensureIsServed($framework);

        return match ($framework) {
            FrontendFramework::React => 'chunks/',
            default => "{$framework->value}/chunks/",
        };
    }

    /**
     * The bare specifiers an application's own components import from the bundle (round 10), each with the id of the
     * shared entry it is mapped to by the root view's import map. The entries sit in `dist/{framework}/shared/` and
     * share the chunks `app.js` loads, so a component built with these specifiers external runs on the bundle's own
     * React or Vue, Inertia adapter and Filament contexts. UI SDK is not mapped: `@filament/react` and `@filament/vue`
     * export the Filament components built on it instead.
     *
     * @return array<string, string>
     */
    public static function getSharedModules(FrontendFramework $framework): array
    {
        static::ensureIsServed($framework);

        $prefix = match ($framework) {
            FrontendFramework::React => 'shared/',
            default => "{$framework->value}/shared/",
        };

        $entries = match ($framework) {
            FrontendFramework::React => [
                'react' => 'react',
                'react/jsx-runtime' => 'react-jsx-runtime',
                'react/jsx-dev-runtime' => 'react-jsx-dev-runtime',
                'react-dom' => 'react-dom',
                'react-dom/client' => 'react-dom-client',
                '@inertiajs/react' => 'inertia-react',
                '@filament/react' => 'filament-react',
            ],
            default => [
                'vue' => 'vue',
                '@inertiajs/vue3' => 'inertia-vue',
                '@filament/vue' => 'filament-vue',
            ],
        };

        return array_map(fn (string $entry): string => $prefix . $entry, $entries);
    }

    protected static function ensureIsServed(FrontendFramework $framework): void
    {
        if (! in_array($framework, static::FRAMEWORKS, strict: true)) {
            throw new LogicException("The Inertia driver has no [{$framework->value}] front end.");
        }
    }
}
