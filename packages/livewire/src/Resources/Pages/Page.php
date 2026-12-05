<?php

namespace Filament\Livewire\Resources\Pages;

use Filament\Facades\Filament;
use Filament\Resources\Pages\Concerns\RendersResourcePage;

/**
 * The Livewire driver's `Page`. Its behaviour is in `Filament\Resources\Pages\Concerns\RendersResourcePage`, shared by both drivers.
 */
abstract class Page extends \Filament\Livewire\Pages\Page
{
    use RendersResourcePage;

    protected static bool $isDiscovered = false;
}

// Defines the older name of this class (`Filament\Resources\Pages\Page`), which type declarations in applications use.
class_exists(\Filament\Resources\Pages\Page::class);
