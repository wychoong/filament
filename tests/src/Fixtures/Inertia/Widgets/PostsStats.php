<?php

namespace Filament\Tests\Fixtures\Inertia\Widgets;

use Filament\Inertia\Widgets\StatsOverviewWidget;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Widgets\StatsOverviewWidget\Stat;

class PostsStats extends StatsOverviewWidget
{
    protected static ?int $sort = 1;

    protected function getStats(): array
    {
        return [
            Stat::make('Posts', Post::query()->count())
                ->description('All posts')
                ->chart([1, 3, 2, Post::query()->count()]),
            Stat::make('Published', Post::query()->where('is_published', true)->count()),
        ];
    }
}
