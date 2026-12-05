<?php

namespace Filament\Inertia\Pages;

use Filament\Actions\Contracts\HasActions;
use Filament\Inertia\Component;
use Filament\Pages\Concerns\RendersBasePage;
use Filament\Schemas\Contracts\HasRenderHookScopes;
use Filament\Schemas\Contracts\HasSchemas;

/**
 * The Inertia driver's `BasePage`. Its behaviour is in `Filament\Pages\Concerns\RendersBasePage`, shared by both drivers.
 */
abstract class BasePage extends Component implements HasActions, HasRenderHookScopes, HasSchemas
{
    use RendersBasePage;
}
