<?php

namespace Filament\Tables\Columns\Summarizers\Concerns;

use Filament\Tables\Columns\Column;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;

trait BelongsToColumn
{
    protected Column $column;

    public function column(Column $column): static
    {
        $this->column = $column;

        return $this;
    }

    public function getColumn(): Column
    {
        return $this->column;
    }

    public function getTable(): Table
    {
        return $this->getColumn()->getTable();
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
