<?php

namespace Filament\Inertia\Resources\RelationManagers;

use Filament\Actions\Contracts\HasActions;
use Filament\Inertia\Component;
use Filament\Resources\RelationManagers\Concerns\RendersRelationManager;
use Filament\Schemas\Contracts\HasRenderHookScopes;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Tables\Contracts\HasTable;

/**
 * The Inertia driver's `RelationManager`. Its behaviour is in `Filament\Resources\RelationManagers\Concerns\RendersRelationManager`, shared by both drivers.
 */
class RelationManager extends Component implements HasActions, HasRenderHookScopes, HasSchemas, HasTable
{
    use RendersRelationManager;
}
