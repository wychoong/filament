<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages;

use Filament\Resources\Pages\EditRecord;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;

class EditPost extends EditRecord
{
    protected static string $resource = PostResource::class;
}
