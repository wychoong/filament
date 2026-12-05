<?php

namespace Filament\Panel\Concerns;

use Filament\Drivers\Contracts\PanelDriver;
use Filament\Enums\FrontendFramework;
use Filament\Facades\Filament;
use LogicException;

trait HasFrontendFramework
{
    protected ?FrontendFramework $frontendFramework = null;

    public function frontendFramework(?FrontendFramework $framework): static
    {
        if (in_array($framework, [FrontendFramework::Vue, FrontendFramework::Svelte], strict: true)) {
            throw new LogicException("The [{$framework->value}] front end is not supported yet. Use [react] or [livewire].");
        }

        $this->frontendFramework = $framework;

        return $this;
    }

    /**
     * Serves this panel with Livewire, the default when `filament/livewire` is installed. Needs `filament/livewire`.
     */
    public function livewire(): static
    {
        return $this->frontendFramework(FrontendFramework::Livewire);
    }

    /**
     * Serves this panel with the Inertia driver's React front end. Needs `filament/inertia`.
     */
    public function react(): static
    {
        return $this->frontendFramework(FrontendFramework::React);
    }

    public function vue(): static
    {
        return $this->frontendFramework(FrontendFramework::Vue);
    }

    public function svelte(): static
    {
        return $this->frontendFramework(FrontendFramework::Svelte);
    }

    /**
     * When no framework is chosen, the panel uses Livewire if `filament/livewire` is installed, and
     * React if only `filament/inertia` is.
     */
    public function getFrontendFramework(): FrontendFramework
    {
        if ($this->frontendFramework) {
            return $this->frontendFramework;
        }

        if ((! Filament::hasFrontendDriver('livewire')) && Filament::hasFrontendDriver('inertia')) {
            return FrontendFramework::React;
        }

        return FrontendFramework::Livewire;
    }

    public function usesInertia(): bool
    {
        return $this->getFrontendFramework()->usesInertia();
    }

    public function getFrontendDriver(): PanelDriver
    {
        return Filament::getFrontendDriver($this->getFrontendFramework()->getDriver(), panel: $this);
    }
}
