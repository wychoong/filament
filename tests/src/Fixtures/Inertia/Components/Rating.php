<?php

namespace Filament\Tests\Fixtures\Inertia\Components;

use Filament\Schemas\Components\Component;
use stdClass;

/**
 * A custom component with only a Blade view name, as an application would write it.
 */
class Rating extends Component
{
    protected string $view = 'fixtures.rating';

    public static function make(): static
    {
        $static = app(static::class);
        $static->viewData([
            'max' => 5,
            'labels' => ['Poor', 'Great'],
            'object' => new stdClass,
        ]);
        $static->configure();

        return $static;
    }
}
