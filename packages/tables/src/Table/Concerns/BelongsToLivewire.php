<?php

namespace Filament\Tables\Table\Concerns;

use Filament\Tables\Contracts\HasTable;

trait BelongsToLivewire
{
    protected HasTable $livewire;

    public function livewire(HasTable $livewire): static
    {
        $this->livewire = $livewire;

        return $this;
    }

    /**
     * The component that owns this object, under either front-end driver: a Livewire component, or a page
     * of the Inertia driver. `getLivewire()` returns the same object, under its older name.
     */
    public function getHost(): HasTable
    {
        return $this->getLivewire();
    }

    public function getLivewire(): HasTable
    {
        return $this->livewire;
    }
}
