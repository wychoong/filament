<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Reports;

use Filament\Resources\Resource;
use Filament\Tests\Fixtures\Inertia\Resources\Reports\Pages\Reports;
use Filament\Tests\Fixtures\Models\Post;

/**
 * A resource whose index page is a custom page without a table, so it has no reorder route.
 */
class ReportResource extends Resource
{
    protected static ?string $model = Post::class;

    protected static ?string $slug = 'reports';

    public static function getPages(): array
    {
        return [
            'index' => Reports::route('/'),
        ];
    }
}
