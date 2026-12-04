<?php

namespace Filament\Tests\Inertia;

use Filament\Inertia\InertiaServiceProvider;
use Filament\Tests\Fixtures\Inertia\Providers\ReactPanelProvider;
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
        ];
    }

    protected function defineEnvironment($app): void
    {
        parent::defineEnvironment($app);

        $app['config']->set('inertia.testing.ensure_pages_exist', false);
        $app['config']->set('inertia.ssr.enabled', false);
    }
}
