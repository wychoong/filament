<?php

namespace Filament\Livewire\Forms\Components\TableSelect\Livewire;

use Filament\Actions\Concerns\InteractsWithActions;
use Filament\Actions\Contracts\HasActions;
use Filament\Forms\Components\TableSelect\Concerns\ConfiguresTableSelectTable;
use Filament\Schemas\Concerns\InteractsWithSchemas;
use Filament\Schemas\Concerns\RestrictsFileUploadsToSchemaComponents;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
use Livewire\Attributes\Locked;
use Livewire\Attributes\Modelable;
use Livewire\Attributes\Reactive;
use Livewire\Component;
use Livewire\WithoutUrlPagination;

class TableSelectLivewireComponent extends Component implements HasActions, HasSchemas, HasTable
{
    use ConfiguresTableSelectTable;
    use InteractsWithActions;
    use InteractsWithSchemas;
    use InteractsWithTable;
    use RestrictsFileUploadsToSchemaComponents;
    use WithoutUrlPagination;

    #[Locked]
    #[Reactive]
    public bool $isDisabled = false;

    #[Locked]
    public bool $shouldIgnoreRelatedRecords = false;

    #[Locked]
    public ?int $maxSelectableRecords = null;

    #[Locked]
    public ?string $model = null;

    #[Locked]
    public ?Model $record = null;

    #[Locked]
    public ?string $relationshipName = null;

    #[Locked]
    public string $tableConfiguration;

    /**
     * @var array<mixed>
     */
    #[Locked]
    public array $tableArguments = [];

    /**
     * @var string | array<string> | null
     */
    #[Modelable]
    public string | array | null $state = null;

    #[Unexposed]
    public function table(Table $table): Table
    {
        return $this->configureTableSelectTable($table);
    }

    #[Unexposed]
    public function render(): string
    {
        return '{{ $this->table }}';
    }
}

// Defines the older name of this class (`Filament\Forms\Components\TableSelect\Livewire\TableSelectLivewireComponent`), which applications use.
class_exists(\Filament\Forms\Components\TableSelect\Livewire\TableSelectLivewireComponent::class);
