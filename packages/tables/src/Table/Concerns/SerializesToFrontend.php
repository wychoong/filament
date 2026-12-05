<?php

namespace Filament\Tables\Table\Concerns;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\BulkAction;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\IconSize;
use Filament\Support\Enums\Width;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Icons\Heroicon;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\ButtonComponent;
use Filament\Support\View\Components\LinkComponent;
use Filament\Support\View\SupportIconAlias;
use Filament\Tables\Columns\Column;
use Filament\Tables\View\TablesIconAlias;
use Illuminate\Contracts\Pagination\CursorPaginator;
use Illuminate\Contracts\Pagination\Paginator;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\UrlWindow;
use Illuminate\Support\Collection;
use Illuminate\Support\Number;
use stdClass;

/**
 * Serialises a table for a JavaScript front end, with the classes and structure of its Blade output.
 *
 * Everything is sent as data: the table's chrome (search, filters, column headings and sorting, selection,
 * record and bulk actions, pagination, empty state), each column's configuration (`Column::toFrontendArray()`)
 * and the data of each cell (`Column::toFrontendCellArray()`). No part of the table is rendered with Blade;
 * the front end renders each column with the component registered under its view name.
 */
trait SerializesToFrontend
{
    /**
     * @param  array<string, string>  $queryString  the query string parameter of each piece of table state (`search`, `sort`, `filters`, `page`, `perPage`)
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(array $queryString = []): array
    {
        $livewire = $this->getLivewire();
        $records = $this->getRecords();
        $columns = $this->getVisibleColumns();
        $sortColumn = $this->getSortColumn();
        $sortDirection = $this->getSortDirection();
        $isSelectionEnabled = $this->isSelectionEnabled();
        $hasDeferredFilters = $this->hasDeferredFilters();

        $bulkActions = collect($this->getFlatBulkActions())
            ->filter(fn (BulkAction | Action $action): bool => $action->isVisible())
            ->map(fn (BulkAction | Action $action): array => $action->toFrontendArray())
            ->values()
            ->all();

        return [
            'type' => 'table',
            'heading' => Frontend::text($this->getHeading()),
            'description' => Frontend::text($this->getDescription()),
            'accessibleLabel' => filled($label = trim(strip_tags((string) $this->getHeading()))) ? $label : $this->getPluralModelLabel(),
            'queryString' => $queryString,
            'columns' => array_values(array_map(
                fn (Column $column): array => $this->getFrontendColumnHeader($column, $sortColumn, $sortDirection),
                $columns,
            )),
            'records' => $this->getFrontendRecords($records, $columns, $isSelectionEnabled),
            'hasRecordActions' => $this->hasRenderRecordActions(),
            'recordActionsAlignment' => match ($this->getRenderRecordActionsAlignment()) {
                Alignment::Center => 'fi-align-center',
                Alignment::Start, Alignment::Left => 'fi-align-start',
                Alignment::Between, Alignment::Justify => 'fi-align-between',
                default => null,
            },
            'recordActionsColumnLabel' => Frontend::text($this->getRecordActionsColumnLabel()),
            'recordActionsColumnAccessibleLabel' => trans_choice('filament-tables::table.columns.actions.label', count($this->getFlatRecordActions())),
            'search' => [
                'isSearchable' => $this->isSearchable(),
                'value' => filled($search = data_get($livewire, 'tableSearch')) ? (string) $search : null,
                'placeholder' => $this->getSearchPlaceholder() ?? __('filament-tables::table.fields.search.placeholder'),
                'label' => __('filament-tables::table.fields.search.label'),
                'debounce' => (int) filter_var($this->getSearchDebounce(), FILTER_SANITIZE_NUMBER_INT),
                'isOnBlur' => $this->isSearchOnBlur(),
                'icon' => Frontend::icon(Heroicon::MagnifyingGlass, TablesIconAlias::SEARCH_FIELD),
            ],
            'sort' => [
                'column' => $sortColumn,
                'direction' => $sortDirection,
            ],
            'filters' => $this->getFrontendFilters($hasDeferredFilters),
            'selection' => [
                'isEnabled' => $isSelectionEnabled && count($bulkActions),
                'pageCheckboxLabel' => __('filament-tables::table.fields.bulk_select_page.label'),
                // A pluralised translation (`1 record selected|:count records selected`), chosen by the browser.
                'selectedCountLabel' => __('filament-tables::table.selection_indicator.selected_count'),
                'locale' => str_replace('_', '-', app()->getLocale()),
                'deselectAllLabel' => __('filament-tables::table.selection_indicator.actions.deselect_all.label'),
                'deselectAllClass' => (new FilamentComponentAttributeBag)->color(LinkComponent::class, 'danger')->class(['fi-link', 'fi-size-md'])->get('class'),
            ],
            'bulkActions' => $bulkActions,
            'headerActions' => collect($this->getHeaderActions())
                ->filter(fn (Action | ActionGroup $action): bool => $action->isVisible())
                ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
                ->values()
                ->all(),
            'pagination' => $this->getFrontendPagination($records),
            'emptyState' => [
                'heading' => Frontend::text($this->getEmptyStateHeading()),
                'description' => Frontend::text($this->getEmptyStateDescription()),
                'icon' => Frontend::icon($this->getEmptyStateIcon(), size: IconSize::Large),
                'actions' => collect($this->getEmptyStateActions())
                    ->filter(fn (Action | ActionGroup $action): bool => $action->isVisible())
                    ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
                    ->values()
                    ->all(),
            ],
            'iconKeys' => [
                'sort' => Frontend::icon(Heroicon::ChevronDown, TablesIconAlias::HEADER_CELL_SORT_BUTTON),
                'sortAsc' => Frontend::icon(Heroicon::ChevronUp, TablesIconAlias::HEADER_CELL_SORT_ASC_BUTTON),
                'sortDesc' => Frontend::icon(Heroicon::ChevronDown, TablesIconAlias::HEADER_CELL_SORT_DESC_BUTTON),
                'previous' => Frontend::icon(Heroicon::ChevronLeft, SupportIconAlias::PAGINATION_PREVIOUS_BUTTON),
                'next' => Frontend::icon(Heroicon::ChevronRight, SupportIconAlias::PAGINATION_NEXT_BUTTON),
            ],
        ];
    }

    /**
     * The column's configuration (`Column::toFrontendArray()`) with the table's sort state.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendColumnHeader(Column $column, ?string $sortColumn, ?string $sortDirection): array
    {
        $isSorted = $sortColumn === $column->getName();
        $isSortable = $column->isSortable() && (! $this->isReordering());
        $configuration = $column->toFrontendArray();

        if ($isSorted) {
            $configuration['attributes']['class'] = trim("{$configuration['attributes']['class']} fi-ta-header-cell-sorted");
        }

        return [
            ...$configuration,
            'isSortable' => $isSortable,
            'sortDirection' => $isSorted ? $sortDirection : null,
            // What the next click sorts by, as `sortTable()` cycles: ascending, descending, then unsorted.
            'nextSort' => match (true) {
                ! $isSortable => null,
                ! $isSorted => "{$column->getName()}:asc",
                $sortDirection === 'asc' => "{$column->getName()}:desc",
                default => null,
            },
        ];
    }

    /**
     * Each record as the data of its cells, row classes, selection and record actions. A cell links to the
     * column's URL or the record's URL, or mounts the column's or the record's action, as the wrapper of a
     * cell in Blade (`Column::renderInTableCell()`) does.
     *
     * @param  Collection<int | string, Model | array<string, mixed>> | Paginator | CursorPaginator  $records
     * @param  array<string, Column>  $columns
     * @return array<array<string, mixed>>
     */
    protected function getFrontendRecords(Collection | Paginator | CursorPaginator $records, array $columns, bool $isSelectionEnabled): array
    {
        $frontendRecords = [];
        $isStriped = false;

        // The same `$rowLoop` object as the Blade table's `@foreach` loop gives columns.
        view()->addLoop($records);

        try {
            foreach ($records as $record) {
                view()->incrementLoopIndices();
                $rowLoop = view()->getLastLoop();
                $frontendRecords[] = $this->getFrontendRecord($record, $rowLoop, $columns, $isSelectionEnabled, $isStriped);
                $isStriped = ! $isStriped;
            }
        } finally {
            view()->popLoop();
        }

        return $frontendRecords;
    }

    /**
     * @param  Model | array<string, mixed>  $record
     * @param  array<string, Column>  $columns
     * @return array<string, mixed>
     */
    protected function getFrontendRecord(Model | array $record, ?stdClass $rowLoop, array $columns, bool $isSelectionEnabled, bool $isStriped): array
    {
        $recordKey = $this->getRecordKey($record);
        $recordUrl = $this->getRecordUrl($record);
        $recordAction = $recordUrl ? null : $this->getRecordAction($record);

        $cells = [];

        foreach ($columns as $column) {
            $column->record($record);
            $column->recordKey($recordKey);
            $column->rowLoop($rowLoop);

            $cells[] = [
                ...$column->toFrontendCellArray(),
                ...$this->getFrontendCellTarget($column, $record, $recordKey, $recordUrl, $recordAction),
            ];
        }

        return [
            'key' => $recordKey,
            'class' => implode(' ', array_filter([
                'fi-ta-row',
                ($recordUrl || $recordAction) ? 'fi-clickable' : null,
                ($this->isStriped() && $isStriped) ? 'fi-striped' : null,
                ...$this->getRecordClasses($record),
            ])),
            'isSelectable' => $isSelectionEnabled && $this->isRecordSelectable($record),
            'checkboxLabel' => __('filament-tables::table.fields.bulk_select_record.label', ['key' => $recordKey]),
            'cells' => $cells,
            'actions' => collect($this->getVisibleRenderRecordActions($record))
                ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
                ->values()
                ->all(),
        ];
    }

    /**
     * Where a click on a cell goes: a URL (`url`, opened in a new tab or visited), an action to mount
     * through the page's action endpoint (`action`), or nothing. A column with state-based URLs links
     * each of its items instead, and a disabled click or reordering turns the cell's link off.
     *
     * @param  Model | array<string, mixed>  $record
     * @return array{url: ?string, hasColumnUrl: bool, shouldOpenUrlInNewTab: bool, action: array{name: string, arguments: array<string, mixed>, context: array<string, mixed>} | null}
     */
    protected function getFrontendCellTarget(Column $column, Model | array $record, string $recordKey, ?string $recordUrl, ?string $recordAction): array
    {
        $columnAction = $this->isReadOnly() ? null : $column->getAction();
        $columnUrl = $column->getUrl();
        $isClickDisabled = $column->isClickDisabled() || $this->isReordering() || $column->hasStateBasedUrls();

        $url = (! $isClickDisabled) && ($columnUrl || ($recordUrl && ($columnAction === null))) ? ($columnUrl ?: $recordUrl) : null;

        $actionName = match (true) {
            $isClickDisabled, filled($url) => null,
            $columnAction instanceof Action => $columnAction->getName(),
            filled($recordAction) && $this->getAction($recordAction) => $recordAction,
            default => null,
        };

        return [
            'url' => $url,
            'hasColumnUrl' => filled($url) && filled($columnUrl),
            'shouldOpenUrlInNewTab' => filled($url) && ($columnUrl ? $column->shouldOpenUrlInNewTab() : $this->shouldOpenRecordUrlInNewTab($record)),
            'action' => $actionName ? [
                'name' => $actionName,
                'arguments' => [],
                'context' => ['table' => true, 'recordKey' => $recordKey],
            ] : null,
        ];
    }

    /**
     * @return array<string, mixed> | null
     */
    protected function getFrontendFilters(bool $hasDeferredFilters): ?array
    {
        if (! $this->isFilterable()) {
            return null;
        }

        $form = $this->getFiltersForm();
        $formWidth = $this->getFiltersFormWidth();

        return [
            'statePath' => $hasDeferredFilters ? 'tableDeferredFilters' : 'tableFilters',
            'state' => Frontend::value($form->getRawState()),
            'isDeferred' => $hasDeferredFilters,
            'schema' => $form->toFrontendArray(),
            'heading' => __('filament-tables::table.filters.heading'),
            'activeCount' => $this->getActiveFiltersCount(),
            'triggerAction' => $this->getFiltersTriggerAction()->toFrontendArray(),
            'applyAction' => ($hasDeferredFilters && ($applyAction = $this->getFiltersApplyAction())->isVisible()) ? $applyAction->toFrontendArray() : null,
            'resetAction' => ($resetAction = $this->getFiltersResetAction())->isVisible() ? $resetAction->defaultView($resetAction::LINK_VIEW)->toFrontendArray() : null,
            'widthClass' => match (true) {
                $formWidth instanceof Width => "fi-width-{$formWidth->value}",
                is_string($formWidth) => $formWidth,
                default => 'fi-width-xs',
            },
        ];
    }

    /**
     * @param  Collection<int | string, Model | array<string, mixed>> | Paginator | CursorPaginator  $records
     * @return array<string, mixed> | null
     */
    protected function getFrontendPagination(Collection | Paginator | CursorPaginator $records): ?array
    {
        if ((! $records instanceof Paginator) || (! $this->hasRenderPagination())) {
            return null;
        }

        // Simple pagination (as table widgets use by default) has "Previous" and "Next" only, as in Blade.
        if (! $records instanceof LengthAwarePaginator) {
            return [
                'pageName' => $records->getPageName(),
                'currentPage' => $records->currentPage(),
                'lastPage' => null,
                'hasPages' => $records->hasPages(),
                'pages' => [],
                'overview' => null,
                'label' => __('filament::components/pagination.label'),
                'onFirstPage' => $records->onFirstPage(),
                'hasMorePages' => $records->hasMorePages(),
                'buttonClass' => (new FilamentComponentAttributeBag)->class(['fi-btn', 'fi-size-md'])->color(ButtonComponent::make(false), 'gray')->get('class'),
                'previousLabel' => __('filament::components/pagination.actions.previous.label'),
                'nextLabel' => __('filament::components/pagination.actions.next.label'),
                'perPage' => $this->getLivewire()->getTableRecordsPerPage(),
                'perPageLabel' => __('filament::components/pagination.fields.records_per_page.label'),
                'perPageOptions' => array_map(
                    fn (int | string $option): array => [
                        'value' => (string) $option,
                        'label' => ($option === 'all') ? __('filament::components/pagination.fields.records_per_page.options.all') : (string) $option,
                    ],
                    $this->getPaginationPageOptions(),
                ),
            ];
        }

        $currentPage = $records->currentPage();
        $pages = [];

        // The same page links as Laravel's paginator views, without creating a view.
        $window = UrlWindow::make($records->onEachSide(1));
        $elements = array_filter([
            $window['first'],
            is_array($window['slider']) ? '...' : null,
            $window['slider'],
            is_array($window['last']) ? '...' : null,
            $window['last'],
        ]);

        foreach ($elements as $element) {
            if (is_string($element)) {
                $pages[] = ['label' => $element, 'page' => null];

                continue;
            }

            if (! is_array($element)) {
                continue;
            }

            foreach (array_keys($element) as $page) {
                $pages[] = [
                    'label' => Number::format($page),
                    'page' => $page,
                    'isActive' => $page === $currentPage,
                    'ariaLabel' => trans_choice('filament::components/pagination.actions.go_to_page.label', $page, ['page' => Number::format($page)]),
                ];
            }
        }

        return [
            'pageName' => $records->getPageName(),
            'currentPage' => $currentPage,
            'lastPage' => $records->lastPage(),
            'hasPages' => $records->hasPages(),
            'pages' => $pages,
            'overview' => trans_choice('filament::components/pagination.overview', $records->total(), [
                'first' => Number::format($records->firstItem() ?? 0),
                'last' => Number::format($records->lastItem() ?? 0),
                'total' => Number::format($records->total()),
            ]),
            'label' => __('filament::components/pagination.label'),
            'onFirstPage' => $records->onFirstPage(),
            'hasMorePages' => $records->hasMorePages(),
            // The "Previous" and "Next" buttons shown on small screens, as `<x-filament::button color="gray">`.
            'buttonClass' => (new FilamentComponentAttributeBag)->class(['fi-btn', 'fi-size-md'])->color(ButtonComponent::make(false), 'gray')->get('class'),
            'previousLabel' => __('filament::components/pagination.actions.previous.label'),
            'nextLabel' => __('filament::components/pagination.actions.next.label'),
            'perPage' => $this->getLivewire()->getTableRecordsPerPage(),
            'perPageLabel' => __('filament::components/pagination.fields.records_per_page.label'),
            'perPageOptions' => array_map(
                fn (int | string $option): array => [
                    'value' => (string) $option,
                    'label' => ($option === 'all') ? __('filament::components/pagination.fields.records_per_page.options.all') : (string) $option,
                ],
                $this->getPaginationPageOptions(),
            ),
        ];
    }
}
