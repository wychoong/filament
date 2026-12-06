<?php

namespace Filament\Tests\Fixtures\Inertia\CustomComponents;

use Filament\Infolists\Components\Entry;

/**
 * An infolist entry rendered by an application's own component, which gets the entry's state.
 */
class StarRatingEntry extends Entry
{
    protected string $view = 'fixtures.star-rating-entry';
}
