<?php

namespace Filament\Resources\Pages\Concerns;

use Filament\Support\Components\Attributes\Unexposed;

trait ManagesRecords
{
    #[Unexposed]
    public function hasResourceBreadcrumbs(): bool
    {
        return false;
    }

    #[Unexposed]
    public function getBreadcrumb(): ?string
    {
        return static::$breadcrumb;
    }
}
