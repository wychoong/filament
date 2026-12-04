<?php

namespace Filament\Actions\Concerns;

use Filament\Actions\Contracts\HasActions;
use Livewire\Component;

trait BelongsToLivewire
{
    protected Component | HasActions $livewire;

    /**
     * The host may be a Livewire component, or a page driven by another front-end driver, which implements `HasActions`.
     */
    public function livewire(Component | HasActions $livewire): static
    {
        $this->livewire = $livewire;

        return $this;
    }

    public function getLivewire(): ?object
    {
        if (isset($this->livewire)) {
            return $this->livewire;
        }

        if ($livewire = $this->getSchemaContainer()?->getLivewire()) {
            return $livewire;
        }

        if ($livewire = $this->getSchemaComponent()?->getLivewire()) {
            return $livewire;
        }

        if ($livewire = $this->getTable()?->getLivewire()) {
            return $livewire;
        }

        return $this->getGroup()?->getLivewire();
    }

    public function getHasActionsLivewire(): ?HasActions
    {
        $livewire = $this->getLivewire();

        if (! $livewire instanceof HasActions) {
            return null;
        }

        return $livewire;
    }
}
