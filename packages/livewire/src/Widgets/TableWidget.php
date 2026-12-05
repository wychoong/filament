<?php

namespace Filament\Livewire\Widgets;

use Filament\Actions\Contracts\HasActions;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Tables\Contracts\HasTable;
use Filament\Widgets\Concerns\RendersTableWidget;

/**
 * The Livewire driver's `TableWidget`. Its behaviour is in `Filament\Widgets\Concerns\RendersTableWidget`, shared by both drivers.
 */
class TableWidget extends Widget implements HasActions, HasSchemas, HasTable
{
    use RendersTableWidget;

    /**
     * @var view-string
     */
    protected string $view = 'filament-widgets::table-widget';
}

// Defines the older name of this class (`Filament\Widgets\TableWidget`), which type declarations in applications use.
class_exists(\Filament\Widgets\TableWidget::class);
