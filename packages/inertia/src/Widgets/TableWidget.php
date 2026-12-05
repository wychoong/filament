<?php

namespace Filament\Inertia\Widgets;

use Filament\Actions\Contracts\HasActions;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Tables\Contracts\HasTable;
use Filament\Widgets\Concerns\RendersTableWidget;

/**
 * The Inertia driver's `TableWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersTableWidget`, shared by both drivers.
 */
class TableWidget extends Widget implements HasActions, HasSchemas, HasTable
{
    use RendersTableWidget;

    /**
     * @var view-string
     */
    protected string $view = 'filament-widgets::table-widget';
}
