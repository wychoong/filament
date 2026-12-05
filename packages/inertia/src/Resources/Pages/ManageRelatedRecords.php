<?php

namespace Filament\Inertia\Resources\Pages;

use Filament\Resources\Pages\Concerns\ManagesRelatedRecords;
use Filament\Tables\Contracts\HasTable;

/**
 * The Inertia driver's `ManageRelatedRecords`. Its behaviour is in `Filament\Resources\Pages\Concerns\ManagesRelatedRecords`, shared by both drivers.
 */
class ManageRelatedRecords extends Page implements HasTable
{
    use ManagesRelatedRecords;
}
