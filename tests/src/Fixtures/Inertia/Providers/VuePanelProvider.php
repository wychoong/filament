<?php

namespace Filament\Tests\Fixtures\Inertia\Providers;

use Filament\Panel;

/**
 * The React fixture panel's resources, pages and widgets in a `vue()` panel at `/vue`, so the same pages are served
 * to both front ends.
 */
class VuePanelProvider extends ReactPanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $this->configureFixturePanel($panel->id('vue')->path('vue')->vue());
    }
}
