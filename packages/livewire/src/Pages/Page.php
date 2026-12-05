<?php

namespace Filament\Livewire\Pages;

use Filament\Facades\Filament;
use Filament\Pages\Concerns\RendersPage;
use Filament\Schemas\Components\Livewire;

/**
 * The Livewire driver's `Page`. Its behaviour is in `Filament\Pages\Concerns\RendersPage`, shared by both drivers.
 */
abstract class Page extends BasePage
{
    use RendersPage;

    protected static string $layout;

    protected string $view = 'filament-panels::pages.page';
}

// Defines the older name of this class (`Filament\Pages\Page`), which type declarations in applications use.
class_exists(\Filament\Pages\Page::class);
