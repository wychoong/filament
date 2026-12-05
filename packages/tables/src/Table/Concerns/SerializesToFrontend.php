<?php

namespace Filament\Tables\Table\Concerns;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\BulkAction;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\GridDirection;
use Filament\Support\Enums\IconSize;
use Filament\Support\Enums\Width;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Icons\Heroicon;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\ButtonComponent;
use Filament\Support\View\Components\LinkComponent;
use Filament\Support\View\SupportIconAlias;
use Filament\Tables\Columns\Column;
use Filament\Tables\Columns\ColumnGroup;
use Filament\Tables\Columns\Layout\Component as ColumnLayoutComponent;
use Filament\Tables\Columns\Summarizers\Summarizer;
use Filament\Tables\Enums\ColumnManagerResetActionPosition;
use Filament\Tables\Enums\RecordActionsPosition;
use Filament\Tables\Grouping\Group;
use Filament\Tables\View\TablesIconAlias;
use Illuminate\Contracts\Pagination\CursorPaginator;
use Illuminate\Contracts\Pagination\Paginator;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\UrlWindow;
use Illuminate\Support\Arr;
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
            'columnGroups' => $this->getFrontendColumnGroups(),
            'records' => $this->getFrontendRecords($records, $columns, $isSelectionEnabled),
            'summaryRows' => $this->getFrontendTrailingSummaryRows($records, $columns),
            'grouping' => $this->getFrontendGrouping(),
            'columnManager' => $this->getFrontendColumnManager(),
            'columnsLayout' => $this->getFrontendColumnsLayout(),
            'reordering' => $this->getFrontendReordering(),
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
        $group = $this->getGrouping();
        $previousRecord = null;
        $previousRecordGroupKey = null;
        $previousRecordGroupTitle = null;

        // The same `$rowLoop` object as the Blade table's `@foreach` loop gives columns.
        view()->addLoop($records);

        try {
            foreach ($records as $record) {
                view()->incrementLoopIndices();
                $rowLoop = view()->getLastLoop();
                $recordGroupKey = $group?->getStringKey($record);
                $recordGroupTitle = $group?->getTitle($record, $recordGroupKey);
                $groupHeader = null;
                $groupSummaryBefore = null;

                // A new group starts, as in `generateRecordsHtml()`: the previous group's summary, then this group's header.
                if ($group && ((string) $recordGroupTitle !== (string) $previousRecordGroupTitle)) {
                    if (filled($previousRecordGroupTitle)) {
                        $groupSummaryBefore = $this->getFrontendGroupSummaryRow($group, $previousRecord, $previousRecordGroupKey, $previousRecordGroupTitle, $columns);
                    }

                    $groupHeader = $this->getFrontendGroupHeader($group, $record, $recordGroupKey, $recordGroupTitle);
                    $isStriped = false;
                }

                $frontendRecord = $this->getFrontendRecord($record, $rowLoop, $columns, $isSelectionEnabled, $isStriped);

                if ($group) {
                    $frontendRecord['groupKey'] = $recordGroupKey;
                    $frontendRecord['groupTitle'] = filled($recordGroupTitle) ? (string) $recordGroupTitle : null;
                    $frontendRecord['groupHeader'] = $groupHeader;
                    $frontendRecord['groupSummaryBefore'] = $groupSummaryBefore;
                }

                $frontendRecords[] = $frontendRecord;
                $isStriped = ! $isStriped;
                $previousRecord = $record;
                $previousRecordGroupKey = $recordGroupKey;
                $previousRecordGroupTitle = $recordGroupTitle;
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

        if ($this->hasColumnsLayout()) {
            return $this->getFrontendLayoutRecord($record, $recordKey, $rowLoop, $recordUrl, $recordAction, $isSelectionEnabled);
        }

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
            'reorderLabel' => $this->getFrontendReorderLabel($record, $recordKey),
            'cells' => $cells,
            'actions' => collect($this->getVisibleRenderRecordActions($record))
                ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
                ->values()
                ->all(),
        ];
    }

    /**
     * A record of a table with a columns layout (`Split`, `Stack`, `Panel`, `Grid`), as `generateGridRecordHtml()`
     * renders it: the layout's components as a tree (`layout`), each column with its cell's data, the collapsible
     * layout (`collapsible`, with whether it starts collapsed), and the record's own URL or action, which wraps the
     * whole layout rather than each cell.
     *
     * @param  Model | array<string, mixed>  $record
     * @return array<string, mixed>
     */
    protected function getFrontendLayoutRecord(Model | array $record, string $recordKey, ?stdClass $rowLoop, ?string $recordUrl, ?string $recordAction, bool $isSelectionEnabled): array
    {
        $layout = array_values(array_filter(array_map(
            fn (Column | ColumnLayoutComponent $component): ?array => $this->getFrontendLayoutNode($component, $record, $recordKey, $rowLoop),
            $this->getColumnsLayout(),
        )));

        $collapsibleLayout = $this->getCollapsibleColumnsLayout()?->record($record)->recordKey($recordKey)->rowLoop($rowLoop);

        return [
            'key' => $recordKey,
            'class' => implode(' ', array_filter([
                'fi-ta-record',
                ($recordUrl || $recordAction) ? 'fi-clickable' : null,
                ...$this->getRecordClasses($record),
            ])),
            'isSelectable' => $isSelectionEnabled && $this->isRecordSelectable($record),
            'checkboxLabel' => __('filament-tables::table.fields.bulk_select_record.label', ['key' => $recordKey]),
            'reorderLabel' => $this->getFrontendReorderLabel($record, $recordKey),
            'cells' => [],
            'layout' => $layout,
            'collapsible' => ($collapsibleLayout && $collapsibleLayout->isVisible()) ? [
                'isCollapsed' => $collapsibleLayout->isCollapsed(),
                'label' => __('filament-tables::table.actions.toggle_record_content.label', ['key' => $recordKey]),
                // The collapsible layout's own element, without the element that would place it in a parent layout.
                'node' => [...$this->getFrontendLayoutNode($collapsibleLayout, $record, $recordKey, $rowLoop), 'wrapper' => null],
            ] : null,
            'url' => (! $this->isReordering()) ? $recordUrl : null,
            'shouldOpenUrlInNewTab' => filled($recordUrl) && $this->shouldOpenRecordUrlInNewTab($record),
            'action' => ((! $this->isReordering()) && filled($recordAction) && $this->getAction($recordAction)) ? [
                'name' => $recordAction,
                'arguments' => [],
                'context' => ['table' => true, 'recordKey' => $recordKey],
            ] : null,
            'actions' => collect($this->getVisibleRenderRecordActions($record))
                ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
                ->values()
                ->all(),
        ];
    }

    /**
     * A node of a record's columns layout: a layout component with its own element's attributes, the element placing
     * it in its parent (`renderInLayout()`), and its components; or a column, with the element placing it and its
     * cell's data. A column in a layout links only to its own URL or action (`Column::renderInLayout()`), and is
     * displayed inline, as Blade sets it. Hidden components are left out.
     *
     * @param  Model | array<string, mixed>  $record
     * @return array<string, mixed> | null
     */
    protected function getFrontendLayoutNode(Column | ColumnLayoutComponent $component, Model | array $record, string $recordKey, ?stdClass $rowLoop): ?array
    {
        $component->record($record)->recordKey($recordKey)->rowLoop($rowLoop);

        if ($component->isHidden()) {
            return null;
        }

        if ($component instanceof ColumnLayoutComponent) {
            return [
                'kind' => 'layout',
                'type' => $component->getFrontendType(),
                'wrapper' => Frontend::attributes($component->getLayoutAttributeBag()),
                'attributes' => $component->getFrontendContainerAttributes(),
                'components' => array_values(array_filter(array_map(
                    fn (Column | ColumnLayoutComponent $child): ?array => $this->getFrontendLayoutNode($child, $record, $recordKey, $rowLoop),
                    $component->getComponents(),
                ))),
            ];
        }

        $component->inline();
        $alignment = $component->getAlignment();

        return [
            'kind' => 'column',
            'name' => $component->getName(),
            'wrapper' => Frontend::attributes((new FilamentComponentAttributeBag)
                ->gridColumn($component->getColumnSpan(), $component->getColumnStart())
                ->class([
                    'fi-growable' => $component->canGrow(),
                    (filled($hiddenFrom = $component->getHiddenFrom()) ? "{$hiddenFrom}:fi-hidden" : ''),
                    (filled($visibleFrom = $component->getVisibleFrom()) ? "{$visibleFrom}:fi-visible" : ''),
                    ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
                ])),
            'cell' => [
                ...$component->toFrontendCellArray(),
                ...$this->getFrontendCellTarget($component, $record, $recordKey, null, null),
            ],
        ];
    }

    /**
     * Record reordering, when the table is reorderable (`isReorderable()`, which includes `authorizeReorder()`): whether
     * the records are being reordered (`reordering=1` in the URL), the trigger action that turns it on and off, which
     * the browser handles by visiting the table with or without that parameter, the handle's icon, the indicator and
     * the labels of each record's keyboard controls. While reordering, the browser posts the new order of the
     * records' keys to the page's `reorder` endpoint.
     *
     * @return array<string, mixed> | null
     */
    protected function getFrontendReordering(): ?array
    {
        if (! $this->isReorderable()) {
            return null;
        }

        $isReordering = $this->isReordering();

        return [
            'isReordering' => $isReordering,
            'triggerAction' => $this->getReorderRecordsTriggerAction($isReordering)->toFrontendArray(),
            'animationDuration' => $this->getReorderAnimationDuration(),
            'indicator' => __('filament-tables::table.reorder_indicator'),
            'handleIcon' => Frontend::icon(Heroicon::Bars2, TablesIconAlias::REORDER_HANDLE),
            'labels' => [
                // `:label`, `:position` and `:count` are replaced in the browser.
                'position' => __('filament-tables::table.reordering.position'),
                'moved' => __('filament-tables::table.reordering.moved'),
                'up' => __('filament-tables::table.actions.move_record_up.label'),
                'down' => __('filament-tables::table.actions.move_record_down.label'),
            ],
        ];
    }

    /**
     * The name of a record in the reordering announcements and its keyboard controls, while reordering: its title, as
     * `generateRecordReorderControlsHtml()` names it, or its key.
     *
     * @param  Model | array<string, mixed>  $record
     */
    protected function getFrontendReorderLabel(Model | array $record, string $recordKey): ?string
    {
        if (! $this->isReordering()) {
            return null;
        }

        return (($record instanceof Model) && ($this->hasCustomRecordTitle() || filled($this->getRecordTitleAttribute())))
            ? $this->getRecordTitle($record)
            : $recordKey;
    }

    /**
     * What a table with a columns layout renders instead of the table element (`generateGridRecordsHtml()`): the list
     * of records with the content grid, the record actions' classes, the collapse button's icon, and the content
     * header's sorting settings (`generateContentHeaderHtml()`).
     *
     * @return array<string, mixed> | null
     */
    protected function getFrontendColumnsLayout(): ?array
    {
        if (! $this->hasColumnsLayout()) {
            return null;
        }

        $contentGrid = $this->getContentGrid();
        $sortableColumns = $this->isReordering() ? [] : array_filter(
            $this->getVisibleColumns(),
            fn (Column $column): bool => $column->isSortable(),
        );

        return [
            'content' => Frontend::attributes((new FilamentComponentAttributeBag)
                ->when($contentGrid, fn (FilamentComponentAttributeBag $attributes) => $attributes->grid($contentGrid))
                ->class([
                    'fi-ta-content',
                    'fi-ta-content-grid' => $contentGrid,
                    'fi-ta-content-grouped' => (bool) $this->getGrouping(),
                ])),
            'label' => $this->getPluralModelLabel(),
            'recordActionsClass' => Arr::toCssClasses([
                'fi-ta-actions fi-wrapped sm:fi-not-wrapped',
                match ($this->getRenderRecordActionsAlignment() ?? Alignment::Start) {
                    Alignment::Center => 'fi-align-center',
                    Alignment::End => 'fi-align-end',
                    default => 'fi-align-start',
                } => (bool) $contentGrid,
                'fi-align-start md:fi-align-end' => ! $contentGrid,
                'fi-ta-actions-before-columns-position' => $this->getRecordActionsPosition() === RecordActionsPosition::BeforeColumns,
            ]),
            'collapseIcon' => Frontend::icon(Heroicon::ChevronDown, TablesIconAlias::COLUMNS_COLLAPSE_BUTTON),
            'sorting' => count($sortableColumns) ? [
                'options' => array_values(array_map(
                    fn (Column $column): array => ['value' => $column->getName(), 'label' => (string) $column->getLabel()],
                    $sortableColumns,
                )),
                'defaultLabel' => (string) $this->getDefaultSortOptionLabel(),
                'columnLabel' => __('filament-tables::table.sorting.fields.column.label'),
                'directionLabel' => __('filament-tables::table.sorting.fields.direction.label'),
                'ascLabel' => __('filament-tables::table.sorting.fields.direction.options.asc'),
                'descLabel' => __('filament-tables::table.sorting.fields.direction.options.desc'),
            ] : null,
        ];
    }

    /**
     * The grouped header row above the column headers when the table has column groups, as
     * `generateColumnGroupsHtml()` renders it: an empty cell for each column outside a group, and a cell spanning
     * the visible columns of each group.
     *
     * @return array<array{label: string | array<string, string> | null, colspan: int, class: ?string, style: ?string}> | null
     */
    protected function getFrontendColumnGroups(): ?array
    {
        if (! $this->hasColumnGroups()) {
            return null;
        }

        $cells = [];

        foreach ($this->getColumnsLayout() as $component) {
            if ($component instanceof Column) {
                if ($component->isVisible() && (! $component->isToggledHidden())) {
                    $cells[] = ['label' => null, 'colspan' => 1, 'class' => null, 'style' => null];
                }

                continue;
            }

            if (! $component instanceof ColumnGroup) {
                continue;
            }

            $count = count($component->getVisibleColumns());

            if (! $count) {
                continue;
            }

            $alignment = $component->getAlignment();

            $cells[] = [
                'label' => Frontend::text($component->getLabel()),
                'colspan' => $count,
                ...Frontend::attributes($component->getExtraHeaderAttributeBag()->class([
                    'fi-ta-header-group-cell',
                    'fi-wrapped' => $component->canHeaderWrap(),
                    ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
                    (filled($hiddenFrom = $component->getHiddenFrom()) ? "{$hiddenFrom}:fi-hidden" : ''),
                    (filled($visibleFrom = $component->getVisibleFrom()) ? "{$visibleFrom}:fi-visible" : ''),
                ])),
            ];
        }

        return $cells;
    }

    /**
     * The grouping settings (the group and direction selects of `generateGroupingSettingsHtml()`), the current
     * grouping, and the query string parameter the browser sets to change it (`group=status:desc`, or `none`).
     *
     * @return array<string, mixed> | null
     */
    protected function getFrontendGrouping(): ?array
    {
        $groups = $this->getGroups();
        $group = $this->getGrouping();

        if (blank($groups) && (! $group)) {
            return null;
        }

        $livewire = $this->getLivewire();

        return [
            'isSettingsVisible' => $this->areRenderGroupingSettingsVisible(),
            'isInDropdownOnDesktop' => $this->areGroupingSettingsInDropdownOnDesktop(),
            'isDirectionHidden' => $this->isGroupingDirectionSettingHidden(),
            'areCollapsedByDefault' => $this->areGroupsCollapsedByDefault(),
            'isGroupsOnly' => $this->isRenderGroupsOnly(),
            'isCollapsible' => $group?->isCollapsible() ?? false,
            'group' => $group?->getId(),
            'direction' => method_exists($livewire, 'getTableGroupingDirection') ? ($livewire->getTableGroupingDirection() ?? 'asc') : 'asc',
            'options' => array_values(array_map(
                fn (Group $group): array => ['value' => $group->getId(), 'label' => (string) $group->getLabel()],
                $groups,
            )),
            'triggerAction' => $this->getGroupRecordsTriggerAction()->toFrontendArray(),
            'labels' => [
                'group' => __('filament-tables::table.grouping.fields.group.label'),
                'direction' => __('filament-tables::table.grouping.fields.direction.label'),
                'asc' => __('filament-tables::table.grouping.fields.direction.options.asc'),
                'desc' => __('filament-tables::table.grouping.fields.direction.options.desc'),
            ],
            'collapseIcon' => Frontend::icon(Heroicon::ChevronUp, TablesIconAlias::GROUPING_COLLAPSE_BUTTON, IconSize::Small),
        ];
    }

    /**
     * A group's header row (`generateTableGroupHeaderHtml()`), or `null` when only groups are shown.
     *
     * @param  Model | array<string, mixed>  $record
     * @return array<string, mixed> | null
     */
    protected function getFrontendGroupHeader(Group $group, Model | array $record, ?string $key, string | Htmlable | null $title): ?array
    {
        if ($this->isRenderGroupsOnly()) {
            return null;
        }

        $label = $group->isTitlePrefixedWithLabel() ? $group->getLabel() : null;
        $description = $group->getDescription($record, $title);

        // The group checkbox (`generateGroupCheckboxHtml()`) selects every selectable record of the group, on every page.
        $hasCheckbox = $this->isRenderSelectionEnabled() && ($this->getMaxSelectableRecords() !== 1);

        return [
            'key' => $key,
            'title' => filled($title) ? (string) $title : null,
            'label' => filled($label) ? (string) $label : null,
            'description' => filled($description) ? (string) $description : null,
            'isCollapsible' => $group->isCollapsible(),
            'headingTag' => $this->getHeadingTag($this->getHeading() ? 1 : 0),
            'checkbox' => $hasCheckbox ? [
                'label' => __('filament-tables::table.fields.bulk_select_group.label', ['title' => $title]),
                'recordKeys' => array_values(array_map(strval(...), $this->getLivewire()->getGroupedSelectableTableRecordKeys($key))),
                'isDisabled' => $this->isSelectionDisabled(),
            ] : null,
        ];
    }

    /**
     * The summary row of a group (after its last record), when the table has summaries.
     *
     * @param  Model | array<string, mixed> | null  $record
     * @param  array<string, Column>  $columns
     * @return array<string, mixed> | null
     */
    protected function getFrontendGroupSummaryRow(Group $group, Model | array | null $record, ?string $key, string | Htmlable | null $title, array $columns): ?array
    {
        // Summaries of tables with a columns layout are not rendered in the front end yet.
        if ($this->isReordering() || (! $this->hasRenderSummary()) || ($record === null) || $this->hasColumnsLayout()) {
            return null;
        }

        $livewire = $this->getLivewire();
        $isGroupsOnly = $this->isRenderGroupsOnly();

        return $this->getFrontendSummaryRow(
            columns: $columns,
            heading: $isGroupsOnly ? (string) $title : __('filament-tables::table.summary.subheadings.group', ['group' => $title, 'label' => $this->getPluralModelLabel()]),
            query: $group->scopeQuery($livewire->getAllTableSummaryQuery(), $record),
            selectedState: $this->getRenderGroupedSummarySelectedState()[$key] ?? [],
            groupColumn: $group->getColumn(),
            isGroupsOnly: $isGroupsOnly,
        );
    }

    /**
     * The rows after the records: the last group's summary, then the table's summary (for the page and for all
     * records when paginated), as `generateRecordsHtml()` and `generateSummaryHtml()` add them.
     *
     * @param  Collection<int | string, Model | array<string, mixed>> | Paginator | CursorPaginator  $records
     * @param  array<string, Column>  $columns
     * @return array<array<string, mixed>>
     */
    protected function getFrontendTrailingSummaryRows(Collection | Paginator | CursorPaginator $records, array $columns): array
    {
        if ((! count($records)) || $this->isReordering() || (! $this->hasRenderSummary()) || $this->hasColumnsLayout()) {
            return [];
        }

        $livewire = $this->getLivewire();
        $group = $this->getGrouping();
        $isGroupsOnly = $this->isRenderGroupsOnly();
        $rows = [];

        if ($group) {
            $lastRecord = collect($records instanceof Paginator || $records instanceof CursorPaginator ? $records->items() : $records)->last();

            if ($livewire->shouldRenderTrailingGroupedTableSummary($lastRecord)) {
                $key = $group->getStringKey($lastRecord);
                $rows[] = $this->getFrontendGroupSummaryRow($group, $lastRecord, $key, $group->getTitle($lastRecord, $key), $columns);
            }
        }

        $pluralModelLabel = $this->getPluralModelLabel();
        $groupColumn = $group?->getColumn();
        $hasPageSummary = $this->hasPageSummary() && (! $isGroupsOnly) && ($records instanceof Paginator) && $records->hasPages();

        if ($hasPageSummary) {
            $pageQuery = $livewire->getPageTableSummaryQuery();

            $rows[] = $this->getFrontendSummaryRow(
                columns: $columns,
                heading: __('filament-tables::table.summary.subheadings.page', ['label' => $pluralModelLabel]),
                query: $pageQuery,
                selectedState: $livewire->getTableSummarySelectedState($pageQuery)[0] ?? [],
            );
        }

        if ($this->hasAllTableSummary()) {
            $allQuery = $livewire->getAllTableSummaryQuery();

            $rows[] = $this->getFrontendSummaryRow(
                columns: $columns,
                heading: __($hasPageSummary ? 'filament-tables::table.summary.subheadings.all' : 'filament-tables::table.summary.heading', ['label' => $pluralModelLabel]),
                query: $allQuery,
                selectedState: $livewire->getTableSummarySelectedState($allQuery)[0] ?? [],
                groupColumn: $groupColumn,
                isGroupsOnly: $isGroupsOnly,
                isStriped: ! $hasPageSummary,
            );
        }

        return array_values(array_filter($rows));
    }

    /**
     * A summary row as `generateSummaryRowHtml()` lays it out: the heading in the first column's cell, spanning the
     * following columns without summaries (or in its own cell when only groups are shown), then a cell per column
     * with its summarizers as data (`Summarizer::toFrontendArray()`).
     *
     * @param  array<string, Column>  $columns
     * @param  array<string, mixed>  $selectedState
     * @return array<string, mixed>
     */
    protected function getFrontendSummaryRow(array $columns, string | Htmlable $heading, ?Builder $query, array $selectedState, ?string $groupColumn = null, bool $isGroupsOnly = false, bool $isStriped = false): array
    {
        if ($isGroupsOnly && $groupColumn) {
            $columns = array_filter($columns, static fn (Column $column): bool => $column->getName() !== $groupColumn);
        }

        $columns = array_values($columns);
        $summarizers = array_map(fn (Column $column): array => $column->getVisibleSummarizers($query), $columns);
        $headingColumnSpan = 1;

        if (! $isGroupsOnly) {
            foreach ($columns as $index => $column) {
                if ($index === 0) {
                    if (filled($column->getHiddenFrom()) || filled($column->getVisibleFrom())) {
                        break;
                    }

                    continue;
                }

                if (count($summarizers[$index]) || filled($column->getHiddenFrom()) || filled($column->getVisibleFrom())) {
                    break;
                }

                $headingColumnSpan++;
            }
        }

        $cells = [];

        if ($isGroupsOnly) {
            $cells[] = ['tag' => 'th', 'class' => 'fi-ta-cell fi-ta-summary-row-heading-cell fi-align-start', 'colspan' => 1, 'heading' => (string) $heading, 'summarizers' => []];
        }

        foreach ($columns as $index => $column) {
            $iteration = $index + 1;

            if (! (($index === 0) || $isGroupsOnly || ($iteration > $headingColumnSpan))) {
                continue;
            }

            $alignment = $column->getAlignment() ?? Alignment::Start;

            if (! $alignment instanceof Alignment) {
                $alignment = filled($alignment) ? (Alignment::tryFrom($alignment) ?? $alignment) : null;
            }

            $isHeadingCell = ($index === 0) && (! $isGroupsOnly);
            $hiddenFrom = $column->getHiddenFrom();
            $visibleFrom = $column->getVisibleFrom();

            $cells[] = [
                'tag' => $isHeadingCell ? 'th' : 'td',
                'class' => Arr::toCssClasses([
                    'fi-ta-cell',
                    ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
                    'fi-ta-summary-row-heading-cell' => $isHeadingCell,
                    'fi-ta-summary-row-heading-cell-responsive' => $isHeadingCell && (filled($hiddenFrom) || filled($visibleFrom)),
                    filled($hiddenFrom) ? "{$hiddenFrom}:fi-hidden" : '',
                    filled($visibleFrom) ? "{$visibleFrom}:fi-visible" : '',
                ]),
                'colspan' => ($isHeadingCell && ($headingColumnSpan > 1)) ? $headingColumnSpan : 1,
                'heading' => $isHeadingCell ? (string) $heading : null,
                'summarizers' => $isHeadingCell ? [] : array_values(array_map(
                    fn (Summarizer $summarizer): array => $summarizer->query($query)->selectedState($selectedState)->toFrontendArray(),
                    $summarizers[$index],
                )),
            ];
        }

        return [
            'class' => Arr::toCssClasses(['fi-ta-row fi-ta-summary-row', 'fi-striped' => $isStriped]),
            'cells' => $cells,
        ];
    }

    /**
     * The column manager (the dropdown of `generateColumnManagerTriggerHtml()`): its trigger and apply actions,
     * labels, grid and width, and the current state of the host's columns (`tableColumns`), which the browser edits
     * and sends to the page's `column-manager` endpoint.
     *
     * @return array<string, mixed> | null
     */
    protected function getFrontendColumnManager(): ?array
    {
        if ((! $this->hasColumnManager()) || $this->hasColumnsLayout()) {
            return null;
        }

        $livewire = $this->getLivewire();
        $width = $this->getColumnManagerWidth();
        $applyAction = $this->getColumnManagerApplyAction();
        $grid = (new FilamentComponentAttributeBag)->grid($this->getColumnManagerColumns(), GridDirection::Column)->class(['fi-ta-col-manager-items']);

        return [
            'state' => $livewire->tableColumns ?? [],
            'hasToggleableColumns' => $this->hasToggleableColumns(),
            'heading' => __('filament-tables::table.column_manager.heading'),
            'headingTag' => $this->getHeadingTag($this->getHeading() ? 1 : 0),
            'resetLabel' => __('filament-tables::table.column_manager.actions.reset.label'),
            'resetClass' => (new FilamentComponentAttributeBag)->color(LinkComponent::class, 'danger')->class(['fi-link', 'fi-size-md'])->get('class'),
            'isResetInFooter' => $this->getColumnManagerResetActionPosition() === ColumnManagerResetActionPosition::Footer,
            'resetButtonClass' => (new FilamentComponentAttributeBag)->class(['fi-btn', 'fi-size-md'])->color(ButtonComponent::make(false), 'danger')->get('class'),
            'triggerAction' => $this->getColumnManagerTriggerAction()->toFrontendArray(),
            'applyAction' => $applyAction->isVisible() ? $applyAction->toFrontendArray() : null,
            'grid' => Frontend::attributes($grid),
            'widthClass' => match (true) {
                $width instanceof Width => "fi-width-{$width->value}",
                is_string($width) => $width,
                default => 'fi-width-xs',
            },
            'maxHeight' => $this->getColumnManagerMaxHeight(),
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
