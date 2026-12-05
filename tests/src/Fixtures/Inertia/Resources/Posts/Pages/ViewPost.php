<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages;

use Filament\Actions\EditAction;
use Filament\Inertia\Resources\Pages\ViewRecord;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;

class ViewPost extends ViewRecord
{
    protected static string $resource = PostResource::class;

    protected function getHeaderActions(): array
    {
        return [
            EditAction::make(),
        ];
    }
}
