<?php

namespace Filament\Inertia\Assets;

use Filament\Enums\FrontendFramework;

/**
 * A Vue component built by the application or a plugin with its own build (`vue` and `@filament/vue` external),
 * registered under the view names it provides for `->vue()` panels.
 */
class VueComponent extends FrontendComponent
{
    public function getFramework(): FrontendFramework
    {
        return FrontendFramework::Vue;
    }
}
