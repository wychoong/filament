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

    protected static function ensureIsServed(FrontendFramework $framework): void
    {
        if (! in_array($framework, static::FRAMEWORKS, strict: true)) {
            throw new LogicException("The Inertia driver has no [{$framework->value}] front end.");
        }
    }
}
