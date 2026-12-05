<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Users\Pages;

use Filament\Inertia\Resources\Pages\EditRecord;
use Filament\Tests\Fixtures\Inertia\Resources\Users\UserResource;

class EditUser extends EditRecord
{
    protected static string $resource = UserResource::class;
}
