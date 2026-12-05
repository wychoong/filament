<?php

namespace Filament\Livewire\Pages;

use Filament\Pages\Concerns\RendersSimplePage;

/**
 * The Livewire driver's `SimplePage`. Its behaviour is in `Filament\Pages\Concerns\RendersSimplePage`, shared by both drivers.
 */
abstract class SimplePage extends BasePage
{
    use RendersSimplePage;

    protected string $view = 'filament-panels::pages.simple';

    protected static string $layout = 'filament-panels::components.layout.simple';
}

// Defines the older name of this class (`Filament\Pages\SimplePage`), which type declarations in applications use.
class_exists(\Filament\Pages\SimplePage::class);
