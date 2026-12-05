<?php

namespace Filament\Tests\Fixtures\Inertia\Widgets;

use Filament\Inertia\Widgets\ChartWidget;
use Filament\Tests\Fixtures\Models\Post;

class PostsChart extends ChartWidget
{
    protected static ?int $sort = 3;

    protected ?string $heading = 'Posts by rating';

    protected ?string $pollingInterval = '2s';

    public ?string $filter = 'all';

    protected function getFilters(): ?array
    {
        return [
            'all' => 'All posts',
            'published' => 'Published',
        ];
    }

    protected function getData(): array
    {
        $query = Post::query();

        if ($this->filter === 'published') {
            $query->where('is_published', true);
        }

        $counts = collect(range(0, 5))
            ->map(fn (int $rating): int => (clone $query)->where('rating', $rating)->count())
            ->all();

        return [
            'datasets' => [
                [
                    'label' => 'Posts',
                    'data' => $counts,
                ],
            ],
            'labels' => ['0', '1', '2', '3', '4', '5'],
        ];
    }

    protected function getType(): string
    {
        return 'bar';
    }
}
