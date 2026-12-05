<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Users\Pages;

use Filament\Inertia\Resources\Pages\ListRecords;
use Filament\Tests\Fixtures\Inertia\Resources\Users\UserResource;

class ListUsers extends ListRecords
{
    protected static string $resource = UserResource::class;
}
