<?php

namespace Filament\Inertia\Assets;

use Filament\Enums\FrontendFramework;

/**
 * A React component built by the application or a plugin with its own build (React, `react/jsx-runtime` and
 * `@filament/react` external), registered under the view names it provides for `->react()` panels.
 */
class ReactComponent extends FrontendComponent
{
    public function getFramework(): FrontendFramework
    {
        return FrontendFramework::React;
    }
}
