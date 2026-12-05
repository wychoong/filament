<?php

namespace Filament\Livewire\Pages;

use Filament\Actions\Contracts\HasActions;
use Filament\Pages\Concerns\RendersBasePage;
use Filament\Schemas\Contracts\HasRenderHookScopes;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\On;
use Livewire\Component;

/**
 * The Livewire driver's `BasePage`. Its behaviour is in `Filament\Pages\Concerns\RendersBasePage`, shared by both drivers.
 */
abstract class BasePage extends Component implements HasActions, HasRenderHookScopes, HasSchemas
{
    use RendersBasePage;

    #[Exposed]
    #[On('refresh-page')]
    public function refresh(): void {}

    #[Unexposed]
    public function render(): View
    {
        return view($this->getView(), $this->getViewData())
            ->layout($this->getLayout(), [
                'livewire' => $this,
                'maxContentWidth' => $this->getMaxContentWidth(),
                ...$this->getLayoutData(),
            ]);
    }
}

// Defines the older name of this class (`Filament\Pages\BasePage`), which type declarations in applications use.
class_exists(\Filament\Pages\BasePage::class);
