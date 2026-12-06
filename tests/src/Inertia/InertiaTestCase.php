<?php

namespace Filament\Tests\Inertia;

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\InertiaServiceProvider;
use Filament\Tests\Fixtures\Inertia\Providers\ReactPanelProvider;
use Filament\Tests\Fixtures\Inertia\Providers\VuePanelProvider;
use Filament\Tests\TestCase;
use Inertia\ServiceProvider as InertiaLaravelServiceProvider;

class InertiaTestCase extends TestCase
{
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
    }
}
