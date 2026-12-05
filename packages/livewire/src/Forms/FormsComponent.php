<?php

namespace Filament\Livewire\Forms;

use Filament\Actions\Concerns\InteractsWithActions;
use Filament\Actions\Contracts\HasActions;
use Filament\Schemas\Concerns\InteractsWithSchemas;
use Filament\Schemas\Contracts\HasSchemas;
use Livewire\Component;

abstract class FormsComponent extends Component implements HasActions, HasSchemas
{
    use InteractsWithActions;
    use InteractsWithSchemas;
}

// Defines the older name of this class (`Filament\Forms\FormsComponent`), which applications use.
class_exists(\Filament\Forms\FormsComponent::class);
