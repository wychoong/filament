<?php

namespace Filament\Livewire\Pages;

use Filament\Actions\Contracts\HasActions;
use Filament\Pages\Concerns\RendersBasePage;
use Filament\Schemas\Contracts\HasRenderHookScopes;
use Filament\Schemas\Contracts\HasSchemas;
use Livewire\Component;

/**
 * The Livewire driver's `BasePage`. Its behaviour is in `Filament\Pages\Concerns\RendersBasePage`, shared by both drivers.
 */
abstract class BasePage extends Component implements HasActions, HasRenderHookScopes, HasSchemas
{
    use RendersBasePage;
}

// Defines the older name of this class (`Filament\Pages\BasePage`), which type declarations in applications use.
class_exists(\Filament\Pages\BasePage::class);
