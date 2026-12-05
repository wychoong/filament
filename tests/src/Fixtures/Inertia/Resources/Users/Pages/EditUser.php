<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Users\Pages;

use Filament\Inertia\Resources\Pages\EditRecord;
use Filament\Tests\Fixtures\Inertia\Resources\Users\UserResource;

class EditUser extends EditRecord
{
    protected static string $resource = UserResource::class;

    /**
     * Shows the form in a tab beside the relation managers in a test.
     */
    public static bool $combinesRelationManagerTabsWithContent = false;

    public function hasCombinedRelationManagerTabsWithContent(): bool
    {
        return static::$combinesRelationManagerTabsWithContent;
    }
}
