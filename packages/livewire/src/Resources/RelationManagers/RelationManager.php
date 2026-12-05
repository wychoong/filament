<?php

namespace Filament\Livewire\Resources\RelationManagers;

use Filament\Actions\Contracts\HasActions;
use Filament\Resources\RelationManagers\Concerns\RendersRelationManager;
use Filament\Schemas\Contracts\HasRenderHookScopes;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Tables\Contracts\HasTable;
use Livewire\Component;

/**
 * The Livewire driver's `RelationManager`. Its behaviour is in `Filament\Resources\RelationManagers\Concerns\RendersRelationManager`, shared by both drivers.
 */
class RelationManager extends Component implements HasActions, HasRenderHookScopes, HasSchemas, HasTable
{
    use RendersRelationManager;
}

// Defines the older name of this class (`Filament\Resources\RelationManagers\RelationManager`), which type declarations in applications use.
class_exists(\Filament\Resources\RelationManagers\RelationManager::class);
