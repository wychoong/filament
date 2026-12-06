<?php

namespace Filament\Tests\Fixtures\Inertia\CustomComponents;

use Filament\Inertia\Widgets\Widget;
use Filament\Tests\Fixtures\Models\Post;

/**
 * A widget rendered by an application's own component, which gets the widget's plain view data.
 */
class StarRatingWidget extends Widget
{
    protected string $view = 'fixtures.star-rating-widget';

    /**
     * @return array<string, mixed>
     */
    protected function getViewData(): array
    {
        return [
            'average' => round((float) Post::query()->avg('rating'), 1),
            'model' => new Post,
        ];
    }
}
