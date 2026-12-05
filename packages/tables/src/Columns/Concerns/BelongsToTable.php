<?php

namespace Filament\Tables\Columns\Concerns;

use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;

trait BelongsToTable
{
    protected ?Table $table = null;

    public function table(?Table $table): static
    {
        $this->table = $table;

        return $this;
    }

    public function getTable(): Table
    {
        return $this->table;
    }

    public function hasTable(): bool
    {
        return isset($this->table);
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
        return $this->getTable()->getLivewire();
    }
}
