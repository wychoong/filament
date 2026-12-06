<?php

namespace Filament\Tests\Fixtures\Inertia\CustomComponents;

use Filament\Tables\Columns\Column;

/**
 * A table column rendered by an application's own component, which gets the record's state.
 */
class StarRatingColumn extends Column
{
    protected string $view = 'fixtures.star-rating-column';
}
