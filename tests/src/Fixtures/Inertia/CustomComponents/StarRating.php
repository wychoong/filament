<?php

namespace Filament\Tests\Fixtures\Inertia\CustomComponents;

use Filament\Forms\Components\Field;

/**
 * A field rendered by an application's own component (`tests/js/inertia-components/{react,vue}/star-rating.*`), built
 * with the Vite preset and registered as a module under its view name.
 */
class StarRating extends Field
{
    protected string $view = 'fixtures.star-rating';

    protected int $maxStars = 5;

    /**
     * @return array<string, mixed>
     */
    protected function getFrontendProps(): array
    {
        return [
            ...parent::getFrontendProps(),
            'max' => $this->maxStars,
        ];
    }
}
