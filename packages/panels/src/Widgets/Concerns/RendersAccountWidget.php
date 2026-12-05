<?php

namespace Filament\Widgets\Concerns;

use Filament\Facades\Filament;
use Filament\Support\Components\Attributes\Unexposed;

trait RendersAccountWidget
{
    #[Unexposed]
    public static function canView(): bool
    {
        return Filament::auth()->check();
    }
}
