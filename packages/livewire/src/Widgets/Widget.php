<?php

namespace Filament\Livewire\Widgets;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Widgets\Concerns\RendersWidget;
use Illuminate\Contracts\View\View;
use Livewire\Component;

/**
 * The Livewire driver's `Widget`. Its behaviour is in `Filament\Widgets\Concerns\RendersWidget`, shared by both drivers.
 */
abstract class Widget extends Component
{
    use RendersWidget;

    #[Unexposed]
    public function render(): View
    {
        return view($this->view, $this->getViewData());
    }
}

// Defines the older name of this class (`Filament\Widgets\Widget`), which type declarations in applications use.
class_exists(\Filament\Widgets\Widget::class);
