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

    public function getLivewire(): HasSchemas
    {
        return $this->livewire;
    }
}
