<?php

namespace Filament\Inertia\Forms;

use Filament\Actions\Concerns\InteractsWithActions;
use Filament\Actions\Contracts\HasActions;
use Filament\Forms\Components\TableSelect\Concerns\ConfiguresTableSelectTable;
use Filament\Inertia\Component;
use Filament\Schemas\Concerns\InteractsWithSchemas;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * The host of a `TableSelect` field's table in a `->react()` panel, as `TableSelectLivewireComponent` is under
 * Livewire. It is built on the server for each request from the field's own configuration
 * (`TableSelect::getTableHostProperties()`); the table's search, sort, filters, page and records per page come from
 * the request body, and its selection is the field's state in the browser's form.
 */
class TableSelectHost extends Component implements HasActions, HasSchemas, HasTable
{
    use ConfiguresTableSelectTable;
    use InteractsWithActions;
    use InteractsWithSchemas;
    use InteractsWithTable;

    public bool $isDisabled = false;

    public bool $shouldIgnoreRelatedRecords = false;

    public ?int $maxSelectableRecords = null;

    public ?string $model = null;

    public ?Model $record = null;

    public ?string $relationshipName = null;

    public string $tableConfiguration;

    /**
     * @var array<mixed>
     */
    public array $tableArguments = [];

    /**
     * @var string | array<string> | null
     */
    public string | array | null $state = null;

    #[Unexposed]
    public function table(Table $table): Table
    {
        return $this->configureTableSelectTable($table);
    }
}
