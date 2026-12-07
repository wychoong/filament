<?php

namespace Filament\Tests\Inertia;

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\InertiaServiceProvider;
use Filament\Tests\Fixtures\Inertia\Providers\ReactPanelProvider;
use Filament\Tests\Fixtures\Inertia\Providers\VuePanelProvider;
use Filament\Tests\TestCase;
use Inertia\ServiceProvider as InertiaLaravelServiceProvider;
use RuntimeException;

class InertiaTestCase extends TestCase
{
    use SendsInertiaVersion;

    protected function getPackageProviders($app): array
    {
        return [
            ...parent::getPackageProviders($app),
            InertiaLaravelServiceProvider::class,
            InertiaServiceProvider::class,
            ReactPanelProvider::class,
            VuePanelProvider::class,
        ];
    }

    protected function defineEnvironment($app): void
    {
        parent::defineEnvironment($app);

        // The monorepo's test environment is not `testing`, so the check is turned on here.
        ComponentRegistry::checkViews();

        $app['config']->set('inertia.testing.ensure_pages_exist', false);
        $app['config']->set('inertia.ssr.enabled', false);

        static::ensureCustomComponentsAreBuilt();
    }

    /**
     * The fixture panels register the test application's own components (`ReactPanelProvider::getCustomComponentAssets()`),
     * which `php artisan filament:assets` publishes: they are built with the Vite preset by
     * `tests/js/build-inertia-components.js` (also part of `npm run test:js`) when missing or older than their sources.
     */
    public static function ensureCustomComponentsAreBuilt(): void
    {
        static $isBuilt = false;

        if ($isBuilt) {
            return;
        }

        $root = dirname(__DIR__, 3);
        $marker = "{$root}/build/inertia-components/vue/custom-page.js";

        $isStale = function () use ($marker, $root): bool {
            if (! file_exists($marker)) {
                return true;
            }

            $sources = [
                ...glob("{$root}/tests/js/inertia-components/*/*") ?: [],
                "{$root}/tests/js/build-inertia-components.js",
                "{$root}/packages/inertia/resources/js/vite/filament-components.js",
            ];

            return max(array_map(filemtime(...), $sources)) > filemtime($marker);
        };

        if ($isStale()) {
            if (! is_dir("{$root}/build")) {
                mkdir("{$root}/build", recursive: true);
            }

            // Parallel test processes build once.
            $lock = fopen("{$root}/build/.inertia-components.lock", 'c');
            flock($lock, LOCK_EX);

            try {
                if ($isStale()) {
                    exec('cd ' . escapeshellarg($root) . ' && node tests/js/build-inertia-components.js 2>&1', $output, $exitCode);

                    if ($exitCode !== 0) {
                        throw new RuntimeException("Building the custom component fixtures failed:\n" . implode("\n", $output));
                    }
                }
            } finally {
                flock($lock, LOCK_UN);
                fclose($lock);
            }
        }

        $isBuilt = true;
    }
}
