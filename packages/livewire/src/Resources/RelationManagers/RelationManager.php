<?php

namespace Filament\Livewire\Resources\RelationManagers;

use Filament\Actions\Contracts\HasActions;
use Filament\Facades\Filament;
use Filament\Resources\RelationManagers\Concerns\RendersRelationManager;
use Filament\Schemas\Contracts\HasRenderHookScopes;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Tables\Contracts\HasTable;
use Illuminate\Contracts\View\View;
use Livewire\Component;

/**
 * The Livewire driver's `RelationManager`. Its behaviour is in `Filament\Resources\RelationManagers\Concerns\RendersRelationManager`, shared by both drivers.
 */
class RelationManager extends Component implements HasActions, HasRenderHookScopes, HasSchemas, HasTable
{
    use RendersRelationManager;

    #[Unexposed]
    public function render(): View
    {
        return view($this->view, $this->getViewData());
    }
}

// Defines the older name of this class (`Filament\Resources\RelationManagers\RelationManager`), which type declarations in applications use.
class_exists(\Filament\Resources\RelationManagers\RelationManager::class);
