<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages;

use Filament\Actions\DeleteAction;
use Filament\Inertia\Resources\Pages\EditRecord;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;

class EditPost extends EditRecord
{
    protected static string $resource = PostResource::class;

    protected function getHeaderActions(): array
    {
        return [
            DeleteAction::make(),
        ];
    }
}
