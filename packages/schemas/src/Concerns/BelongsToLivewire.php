<?php

namespace Filament\Schemas\Concerns;

use Filament\Schemas\Contracts\HasSchemas;

trait BelongsToLivewire
{
    protected ?HasSchemas $livewire = null;

    public function livewire(?HasSchemas $livewire = null): static
    {
        $this->livewire = $livewire;

        return $this;
    }

    /**
     * The component that owns this object, under either front-end driver: a Livewire component, or a page
     * of the Inertia driver. `getLivewire()` returns the same object, under its older name.
     */
    public function getHost(): HasSchemas
    {
        return $this->getLivewire();
    }

    public function getLivewire(): HasSchemas
    {
        return $this->livewire;
    }
}
