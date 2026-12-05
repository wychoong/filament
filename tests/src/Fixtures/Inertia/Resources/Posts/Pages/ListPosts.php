<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages;

use Filament\Actions\CreateAction;
use Filament\Inertia\Resources\Pages\ListRecords;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;

class ListPosts extends ListRecords
{
    protected static string $resource = PostResource::class;

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make(),
        ];
    }
}
