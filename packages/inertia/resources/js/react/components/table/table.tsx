import { Link, router, usePage as useInertiaPage } from '@inertiajs/react'
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import {
    Fragment,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ChangeEvent,
    type ComponentType,
    type ReactNode,
} from 'react'
import { createFormStore } from '../../../core/form-store.ts'
import { pluralize, tableUrl, type QueryValue } from '../../../core/table.ts'
import type { ComponentNode, SchemaNode, Text } from '../../../core/types.ts'
import { PageContext, usePage } from '../../context.tsx'
import {
    resolveComponent,
    type FilamentComponentProps,
} from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    plainText,
    textProps,
} from '../../utilities.tsx'
import { Action } from '../actions/action.tsx'
import {
    SortableItem,
    SortableList,
    type SortableItemState,
} from '../../sortable.tsx'
import { Icon } from '../icon.tsx'
import { MissingView } from '../missing.tsx'
import { Schema } from '../schema.tsx'
import { Tooltip } from '../tooltip.tsx'
import type { CellNode, ColumnComponentProps, ColumnNode } from './columns.tsx'
import { StatChart, Widget } from '../widgets/widgets.tsx'
import { TableContext, type TableContextValue } from './table-context.tsx'
import { Cell } from './cell.tsx'
import {
    ReorderControls,
    useRecordReordering,
    type ReorderingNode,
} from './table-reordering.tsx'
import {
    ContentHeader,
    GridRecords,
    layoutColumnComponents,
    type ColumnsLayoutNode,
    type LayoutRecordNode,
} from './table-layout.tsx'
import {
    ColumnGroupsRow,
    ColumnManager,
    GroupCheckbox,
    GroupHeaderRow,
    GroupingSettings,
    SummaryRow,
    useCollapsedGroups,
    type ColumnGroupCell,
    type ColumnManagerNode,
    type GroupHeaderNode,
    type GroupingNode,
    type SummaryRowNode,
} from './table-structure.tsx'

/** The props a table visit asks for, as an Inertia partial reload. */
export const TABLE_PROPS = ['table', 'filament', 'errors']

type Attributes = { class: string | null; style: string | null }

type RecordNode = {
    key: string
    reorderLabel?: string | null
    class: string
    isSelectable: boolean
    checkboxLabel: string
    cells: CellNode[]
    actions: ComponentNode[]
    groupKey?: string | null
    groupTitle?: string | null
    groupHeader?: GroupHeaderNode | null
    groupSummaryBefore?: SummaryRowNode | null
}

type PaginationNode = {
    pageName: string
    currentPage: number
    lastPage: number
    hasPages: boolean
    onFirstPage: boolean
    hasMorePages: boolean
    buttonClass: string
    pages: Array<{
        label: string
        page: number | null
        isActive?: boolean
        ariaLabel?: string
    }>
    overview: string
    label: string
    previousLabel: string
    nextLabel: string
    perPage: number | string
    perPageLabel: string
    perPageOptions: Array<{ value: string; label: string }>
}

export type TableNode = {
    type: 'table'
    /** The relation manager or widget the table belongs to, named in cell requests (`{relationManager: key}`). */
    host?: Record<string, string>
    heading: Text
    description: Text
    accessibleLabel: string
    queryString: {
        search: string | null
        sort: string | null
        filters: string | null
        perPage: string | null
        page: string
        group?: string | null
        reordering?: string | null
    }
    columns: ColumnNode[]
    columnGroups?: ColumnGroupCell[] | null
    records: RecordNode[]
    summaryRows?: SummaryRowNode[]
    grouping?: GroupingNode | null
    columnManager?: ColumnManagerNode | null
    columnsLayout?: ColumnsLayoutNode | null
    reordering?: ReorderingNode | null
    reorderUrl?: string | null
    hasRecordActions: boolean
    recordActionsAlignment: string | null
    recordActionsColumnLabel: Text
    recordActionsColumnAccessibleLabel: string
    search: {
        isSearchable: boolean
        value: string | null
        placeholder: string
        label: string
        debounce: number
        isOnBlur: boolean
        icon: string | null
    }
    sort: { column: string | null; direction: string | null }
    filters: {
        statePath: string
        state: Record<string, unknown> | null
        isDeferred: boolean
        schema: SchemaNode
        heading: string
        activeCount: number
        triggerAction: ComponentNode & {
            attributes: Attributes
            icon: string | null
            label: Text
            badge: Text
            badgeClass: string | null
        }
        applyAction: ComponentNode | null
        resetAction: ComponentNode | null
        widthClass: string
    } | null
    selection: {
        isEnabled: boolean
        pageCheckboxLabel: string
        selectedCountLabel: string
        locale: string
        deselectAllLabel: string
        deselectAllClass: string
    }
    bulkActions: ComponentNode[]
    headerActions?: ComponentNode[]
    pagination: PaginationNode | null
    emptyState: {
        heading: Text
        description: Text
        icon: string | null
        actions: ComponentNode[]
    }
    iconKeys: Record<
        'sort' | 'sortAsc' | 'sortDesc' | 'previous' | 'next',
        string | null
    >
}

/**
 * Renders the page's table, from the page's `table` prop, as `EmbeddedTable` renders it in Blade.
 */
export function EmbeddedTable() {
    const { props } = useInertiaPage<{ table?: TableNode | null }>()

    if (!props.table) {
        return null
    }

    return <Table table={props.table} />
}

/**
 * Renders a component embedded with the `Livewire` schema component. A relation manager is sent with its
 * table, rendered with the same markup as the relation manager's Blade view; its table's state lives in the
 * query string under the relation manager's prefix, and changing it reloads the page's content. Any other
 * embedded component shows the "not available" placeholder.
 */
export function EmbeddedComponent({ node }: FilamentComponentProps) {
    const table = node.props.table as TableNode | undefined

    // A widget: its content is the page's `widgets` prop under its key.
    if (node.props.widget) {
        return <Widget node={node} />
    }

    if (!table) {
        return <MissingView view={node.props.component as string} />
    }

    return (
        <div className="fi-resource-relation-manager">
            <Table table={table} isEmbedded />
        </div>
    )
}

/**
 * A stat of a stats overview widget, with the same markup as its Blade view, and its chart.
 */
export function Stat({ node }: FilamentComponentProps) {
    const props = node.props
    const Tag = props.url ? 'a' : 'div'

    const descriptionIcon = props.descriptionIcon ? (
        <Icon icon={props.descriptionIcon} />
    ) : null

    return (
        <Tag
            className={props.class ?? 'fi-wi-stats-overview-stat'}
            href={props.url ?? undefined}
            target={
                props.url && props.shouldOpenUrlInNewTab ? '_blank' : undefined
            }
        >
            <div className="fi-wi-stats-overview-stat-content">
                <div className="fi-wi-stats-overview-stat-label-ctn">
                    {props.icon && <Icon icon={props.icon} />}
                    <span
                        className="fi-wi-stats-overview-stat-label"
                        {...textProps(props.label)}
                    />
                </div>

                {isFilled(props.value) ? (
                    <div
                        className="fi-wi-stats-overview-stat-value"
                        {...textProps(props.value)}
                    />
                ) : (
                    <div
                        className="fi-wi-stats-overview-stat-placeholder"
                        {...textProps(props.placeholder)}
                    />
                )}

                {isFilled(props.description) && (
                    <div className={props.descriptionClass}>
                        {props.descriptionIconPosition === 'before' &&
                            descriptionIcon}
                        <span {...textProps(props.description)} />
                        {props.descriptionIconPosition !== 'before' &&
                            descriptionIcon}
                    </div>
                )}
            </div>

            {props.chart && <StatChart chart={props.chart} />}
        </Tag>
    )
}

/**
 * Renders a render hook's output, which the server sends as HTML.
 */
export function RenderHook({ node }: FilamentComponentProps) {
    const html = node.props.html as string | null

    if (!html?.trim()) {
        return null
    }

    return <div dangerouslySetInnerHTML={{ __html: html }} />
}

/**
 * What a table whose state is kept by its owner (a table select field) does instead of visiting URLs: its search,
 * sort, filters, page and records per page change through `visit()` (keyed by the table's query string names), it
 * reloads through `reload()`, and its selection is `selected` (a field's state) rather than the page's bulk selection.
 */
export type TableController = {
    visit: (changes: Record<string, QueryValue | undefined>) => void
    reload: (onFinish: () => void) => void
    selected: string[]
    setSelected: (keys: string[]) => void
    /** Selection is shown even without bulk actions; at most this many records (`1` makes it a single choice). */
    maxSelectable?: number | null
    isSelectionDisabled?: boolean
}

/**
 * A table with the same markup as `Table::toHtml()`. Search, sort, filters and pagination live in the
 * query string; changing them reloads only the `table` prop. A table given a `controller` takes its state and
 * selection from it instead, and never touches the URL.
 */
export function Table({
    table,
    isEmbedded = false,
    controller,
}: {
    table: TableNode
    /**
     * Whether the table is embedded in the page's content (a relation manager's or a widget's), rather than the
     * page's own `table` prop: changing its state reloads the page's content, and its filters form has a store of
     * its own, as its state path (`tableDeferredFilters`) is the same as the page table's.
     */
    isEmbedded?: boolean
    controller?: TableController
}) {
    const page = usePage()
    const { reloadPage } = page
    const maxSelectable = controller?.maxSelectable ?? null
    const selected = (controller?.selected ??
        page.selectedTableRecords) as string[]
    const setSelectedTableRecords = (keys: string[]) => {
        if (!controller) {
            page.setSelectedTableRecords(keys)

            return
        }

        if (controller.isSelectionDisabled) {
            return
        }

        // A single choice keeps the record chosen last; a limited one refuses records past the limit.
        controller.setSelected(
            maxSelectable === 1
                ? keys.filter((key) => !selected.includes(key)).slice(-1)
                : maxSelectable !== null
                  ? keys.slice(0, Math.max(maxSelectable, selected.length))
                  : keys,
        )
    }

    const visit = (
        changes: Record<string, QueryValue | undefined>,
        shouldResetPage = true,
    ) => {
        if (controller) {
            controller.visit({
                ...changes,
                ...(shouldResetPage ? { [table.queryString.page]: null } : {}),
            })

            return
        }

        const url = tableUrl(window.location.href, {
            ...changes,
            ...(shouldResetPage ? { [table.queryString.page]: null } : {}),
        })

        if (isEmbedded) {
            reloadPage(url)

            return
        }

        router.get(
            url,
            {},
            {
                only: TABLE_PROPS,
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        )
    }

    const selectableKeys = table.records
        .filter((record) => record.isSelectable)
        .map((record) => record.key)
    const isPageSelected =
        selectableKeys.length > 0 &&
        selectableKeys.every((key) => selected.includes(key))

    const toggleRecord = (key: string) =>
        setSelectedTableRecords(
            selected.includes(key)
                ? selected.filter((selectedKey) => selectedKey !== key)
                : [...selected, key],
        )

    const togglePage = () =>
        setSelectedTableRecords(
            isPageSelected
                ? selected.filter((key) => !selectableKeys.includes(key))
                : [...new Set([...selected, ...selectableKeys])],
        )

    const reordering = table.reordering ?? null
    const isReordering = Boolean(reordering?.isReordering)
    // While reordering, records are neither selected nor acted on, as in Blade.
    const isSelectionEnabled =
        (Boolean(controller) || table.selection.isEnabled) && !isReordering
    const hasRecordActions = table.hasRecordActions && !isReordering

    const pageCheckbox =
        controller && maxSelectable !== null ? null : (
            <input
                type="checkbox"
                autoComplete="off"
                aria-label={table.selection.pageCheckboxLabel}
                className="fi-ta-page-checkbox fi-checkbox-input"
                checked={isPageSelected}
                onChange={togglePage}
            />
        )
    const grouping = table.grouping ?? null
    const columnManager = table.columnManager ?? null
    const hasHeaderToolbar =
        (isSelectionEnabled && table.bulkActions.length > 0) ||
        table.search.isSearchable ||
        table.filters !== null ||
        Boolean(grouping?.isSettingsVisible) ||
        columnManager !== null ||
        reordering !== null
    const collapsedGroups = useCollapsedGroups(
        grouping,
        table.records.map((record) => record.groupTitle ?? null),
    )
    const rowColumnsCount = table.columns.length + (hasRecordActions ? 1 : 0)
    const headerActions = table.headerActions ?? []
    const hasHeading =
        isFilled(table.heading) ||
        isFilled(table.description) ||
        headerActions.length > 0
    const hasRecords = table.records.length > 0

    const tableContext: TableContextValue = {
        host: table.host ?? {},
        reload: (onFinish) => {
            if (controller) {
                controller.reload(onFinish)

                return
            }

            if (isEmbedded) {
                reloadPage(window.location.href, onFinish)

                return
            }

            router.reload({ only: TABLE_PROPS, onFinish })
        },
    }

    const reorder = useRecordReordering({
        reordering,
        records: table.records,
        host: table.host ?? {},
        reorderUrl: table.reorderUrl,
        strategy: table.columnsLayout ? 'grid' : 'vertical',
        reload: tableContext.reload,
    })
    const records = reorder.orderedRecords

    const renderGroupCheckbox = (header: GroupHeaderNode | null | undefined) =>
        isSelectionEnabled &&
        header?.checkbox && (
            <GroupCheckbox
                checkbox={header.checkbox}
                selected={selected}
                onChange={setSelectedTableRecords}
            />
        )

    const renderReorderControls = (
        record: { key: string; reorderLabel?: string | null },
        index: number,
        sortable: SortableItemState,
    ) =>
        reordering && (
            <ReorderControls
                reordering={reordering}
                record={record}
                position={index + 1}
                count={records.length}
                sortable={sortable}
            />
        )

    return (
        <TableContext.Provider value={tableContext}>
            <div className="fi-ta">
                {reordering && (
                    <span
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                        className="fi-sr-only"
                    >
                        {reorder.announcement}
                    </span>
                )}
                <div
                    className={classNames('fi-ta-ctn', {
                        'fi-ta-ctn-with-header': hasHeading || hasHeaderToolbar,
                        'fi-ta-ctn-with-footer': table.pagination !== null,
                        'fi-ta-ctn-with-content-layout': Boolean(
                            table.columnsLayout,
                        ),
                    })}
                >
                    <div className="fi-ta-main">
                        {hasHeading && (
                            <div className="fi-ta-header">
                                <div>
                                    {isFilled(table.heading) && (
                                        <h3
                                            className="fi-ta-header-heading"
                                            {...textProps(table.heading)}
                                        />
                                    )}
                                    {isFilled(table.description) && (
                                        <p
                                            className="fi-ta-header-description"
                                            {...textProps(table.description)}
                                        />
                                    )}
                                </div>

                                {headerActions.length > 0 && (
                                    <div className="fi-ta-actions fi-align-start fi-wrapped">
                                        {headerActions.map((action, index) => (
                                            <Action
                                                key={action.key ?? index}
                                                node={action}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {hasHeaderToolbar && (
                            <div className="fi-ta-header-ctn">
                                <div className="fi-ta-header-toolbar">
                                    <div className="fi-ta-actions fi-align-start fi-wrapped">
                                        {reordering && (
                                            <Action
                                                node={reordering.triggerAction}
                                                onClick={() =>
                                                    visit({
                                                        [table.queryString
                                                            .reordering ??
                                                        'reordering']:
                                                            isReordering
                                                                ? null
                                                                : 1,
                                                    })
                                                }
                                            />
                                        )}

                                        {selected.length > 0 &&
                                            !isReordering &&
                                            table.bulkActions.map((action) => (
                                                <Action
                                                    key={
                                                        action.key ??
                                                        action.type
                                                    }
                                                    node={action}
                                                />
                                            ))}

                                        {grouping?.isSettingsVisible && (
                                            <GroupingSettings
                                                grouping={grouping}
                                                onChange={(value) =>
                                                    visit({
                                                        [table.queryString
                                                            .group ?? 'group']:
                                                            value,
                                                    })
                                                }
                                            />
                                        )}
                                    </div>

                                    <div>
                                        {table.search.isSearchable && (
                                            <SearchField
                                                search={table.search}
                                                onSearch={(value) =>
                                                    visit({
                                                        [table.queryString
                                                            .search ??
                                                        'search']:
                                                            value || null,
                                                    })
                                                }
                                            />
                                        )}

                                        {table.filters && (
                                            <FiltersScope
                                                filters={table.filters}
                                                isScoped={
                                                    isEmbedded ||
                                                    Boolean(controller)
                                                }
                                            >
                                                <FiltersDropdown
                                                    filters={table.filters}
                                                    onApply={(state) =>
                                                        visit({
                                                            [table.queryString
                                                                .filters ??
                                                            'filters']: state,
                                                        })
                                                    }
                                                />
                                            </FiltersScope>
                                        )}

                                        {columnManager && (
                                            <ColumnManager
                                                manager={columnManager}
                                                host={table.host ?? {}}
                                                onApplied={() =>
                                                    tableContext.reload(
                                                        () => {},
                                                    )
                                                }
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {isReordering && reordering && (
                            <div
                                role="status"
                                aria-live="polite"
                                className="fi-ta-reorder-indicator"
                            >
                                {reorder.isSaving && (
                                    <svg
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="fi-icon fi-loading-indicator"
                                        aria-hidden="true"
                                    >
                                        <path
                                            clipRule="evenodd"
                                            d="M12 19C15.866 19 19 15.866 19 12C19 8.13401 15.866 5 12 5C8.13401 5 5 8.13401 5 12C5 15.866 8.13401 19 12 19ZM12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
                                            fill="currentColor"
                                            fillRule="evenodd"
                                            opacity="0.2"
                                        />
                                        <path
                                            d="M2 12C2 6.47715 6.47715 2 12 2V5C8.13401 5 5 8.13401 5 12H2Z"
                                            fill="currentColor"
                                        />
                                    </svg>
                                )}
                                {reordering.indicator}
                            </div>
                        )}

                        {selected.length > 0 && !isReordering && (
                            <div
                                role="status"
                                aria-live="polite"
                                aria-atomic="true"
                                className="fi-ta-selection-indicator"
                            >
                                <div>
                                    <span>
                                        {pluralize(
                                            table.selection.selectedCountLabel,
                                            selected.length,
                                            {
                                                count: new Intl.NumberFormat(
                                                    table.selection.locale,
                                                ).format(selected.length),
                                            },
                                        )}
                                    </span>
                                </div>
                                <div>
                                    <div className="fi-ta-selection-indicator-actions-ctn">
                                        <button
                                            type="button"
                                            className={
                                                table.selection.deselectAllClass
                                            }
                                            onClick={() =>
                                                setSelectedTableRecords([])
                                            }
                                        >
                                            <span className="fi-link-label">
                                                {
                                                    table.selection
                                                        .deselectAllLabel
                                                }
                                            </span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="fi-ta-content-ctn fi-fixed-positioning-context">
                            {hasRecords && table.columnsLayout ? (
                                <>
                                    <ContentHeader
                                        layout={table.columnsLayout}
                                        sort={table.sort}
                                        pageCheckbox={
                                            isSelectionEnabled
                                                ? pageCheckbox
                                                : null
                                        }
                                        onSort={(sort) =>
                                            visit({
                                                [table.queryString.sort ??
                                                'sort']: sort,
                                            })
                                        }
                                    />
                                    <GridRecords
                                        layout={table.columnsLayout}
                                        records={records as LayoutRecordNode[]}
                                        columns={table.columns}
                                        selected={selected}
                                        collapsedGroups={collapsedGroups}
                                        collapseIcon={
                                            grouping?.collapseIcon ?? null
                                        }
                                        isGroupsOnly={Boolean(
                                            grouping?.isGroupsOnly,
                                        )}
                                        isGroupCollapsible={Boolean(
                                            grouping?.isCollapsible,
                                        )}
                                        isReordering={isReordering}
                                        renderReorderControls={
                                            renderReorderControls
                                        }
                                        renderGroupCheckbox={(record) =>
                                            renderGroupCheckbox(
                                                record.groupHeader,
                                            )
                                        }
                                        sortableList={reorder.sortableList}
                                        onToggleRecord={toggleRecord}
                                    />
                                </>
                            ) : hasRecords ? (
                                <table
                                    aria-label={table.accessibleLabel}
                                    className="fi-ta-table"
                                >
                                    <thead>
                                        {table.columnGroups && (
                                            <ColumnGroupsRow
                                                cells={table.columnGroups}
                                                hasSelection={
                                                    isSelectionEnabled ||
                                                    isReordering
                                                }
                                                hasRecordActions={
                                                    hasRecordActions
                                                }
                                            />
                                        )}
                                        <tr>
                                            {isReordering && <th />}
                                            {isSelectionEnabled && (
                                                <th
                                                    scope="col"
                                                    className="fi-ta-cell fi-ta-selection-cell"
                                                >
                                                    {pageCheckbox}
                                                </th>
                                            )}

                                            {table.columns.map((column) => (
                                                <ColumnHeader
                                                    key={column.name}
                                                    column={column}
                                                    icons={table.iconKeys}
                                                    onSort={(sort) =>
                                                        visit({
                                                            [table.queryString
                                                                .sort ??
                                                            'sort']: sort,
                                                        })
                                                    }
                                                />
                                            ))}

                                            {hasRecordActions &&
                                                (isFilled(
                                                    table.recordActionsColumnLabel,
                                                ) ? (
                                                    <th
                                                        scope="col"
                                                        className="fi-ta-header-cell"
                                                        {...textProps(
                                                            table.recordActionsColumnLabel,
                                                        )}
                                                    />
                                                ) : (
                                                    <th
                                                        scope="col"
                                                        aria-label={
                                                            table.recordActionsColumnAccessibleLabel
                                                        }
                                                        className="fi-ta-actions-header-cell fi-ta-empty-header-cell"
                                                    />
                                                ))}
                                        </tr>
                                    </thead>

                                    <tbody className="fi-ta-records">
                                        <SortableList {...reorder.sortableList}>
                                            {records.map((record, index) => (
                                                <Fragment key={record.key}>
                                                    {record.groupSummaryBefore && (
                                                        <SummaryRow
                                                            row={
                                                                record.groupSummaryBefore
                                                            }
                                                            hasSelection={
                                                                isSelectionEnabled ||
                                                                isReordering
                                                            }
                                                            hasRecordActions={
                                                                hasRecordActions
                                                            }
                                                        />
                                                    )}
                                                    {record.groupHeader && (
                                                        <GroupHeaderRow
                                                            header={
                                                                record.groupHeader
                                                            }
                                                            colSpan={
                                                                rowColumnsCount
                                                            }
                                                            hasSelection={
                                                                isSelectionEnabled ||
                                                                isReordering
                                                            }
                                                            collapseIcon={
                                                                grouping?.collapseIcon ??
                                                                null
                                                            }
                                                            isCollapsed={collapsedGroups.isCollapsed(
                                                                record.groupTitle ??
                                                                    null,
                                                            )}
                                                            onToggle={() =>
                                                                collapsedGroups.toggle(
                                                                    record.groupTitle ??
                                                                        null,
                                                                )
                                                            }
                                                            checkbox={renderGroupCheckbox(
                                                                record.groupHeader,
                                                            )}
                                                        />
                                                    )}
                                                    {!grouping?.isGroupsOnly && (
                                                        <SortableItem
                                                            id={record.key}
                                                        >
                                                            {(sortable) => (
                                                                <tr
                                                                    ref={
                                                                        sortable.itemRef
                                                                    }
                                                                    style={
                                                                        sortable.itemStyle
                                                                    }
                                                                    {...sortable.pointerListeners}
                                                                    className={classNames(
                                                                        record.class,
                                                                        {
                                                                            'fi-sortable-ghost':
                                                                                sortable.isDragging,
                                                                            'fi-selected':
                                                                                selected.includes(
                                                                                    record.key,
                                                                                ),
                                                                            'fi-collapsed':
                                                                                Boolean(
                                                                                    grouping?.isCollapsible,
                                                                                ) &&
                                                                                collapsedGroups.isCollapsed(
                                                                                    record.groupTitle ??
                                                                                        null,
                                                                                ),
                                                                        },
                                                                    )}
                                                                    data-sortable-item={
                                                                        isReordering
                                                                            ? record.key
                                                                            : undefined
                                                                    }
                                                                >
                                                                    {isReordering && (
                                                                        <td className="fi-ta-cell">
                                                                            {renderReorderControls(
                                                                                record,
                                                                                index,
                                                                                sortable,
                                                                            )}
                                                                        </td>
                                                                    )}
                                                                    {isSelectionEnabled && (
                                                                        <td className="fi-ta-cell fi-ta-selection-cell">
                                                                            {record.isSelectable && (
                                                                                <input
                                                                                    type="checkbox"
                                                                                    autoComplete="off"
                                                                                    aria-label={
                                                                                        record.checkboxLabel
                                                                                    }
                                                                                    value={
                                                                                        record.key
                                                                                    }
                                                                                    className="fi-ta-record-checkbox fi-checkbox-input"
                                                                                    disabled={Boolean(
                                                                                        controller?.isSelectionDisabled,
                                                                                    )}
                                                                                    checked={selected.includes(
                                                                                        record.key,
                                                                                    )}
                                                                                    onChange={() =>
                                                                                        toggleRecord(
                                                                                            record.key,
                                                                                        )
                                                                                    }
                                                                                />
                                                                            )}
                                                                        </td>
                                                                    )}

                                                                    {record.cells.map(
                                                                        (
                                                                            cell,
                                                                            index,
                                                                        ) => (
                                                                            <td
                                                                                key={
                                                                                    cell.name
                                                                                }
                                                                                className={
                                                                                    cell.class ??
                                                                                    undefined
                                                                                }
                                                                                style={parseStyle(
                                                                                    cell.style,
                                                                                )}
                                                                            >
                                                                                <Cell
                                                                                    cell={
                                                                                        cell
                                                                                    }
                                                                                    column={
                                                                                        table
                                                                                            .columns[
                                                                                            index
                                                                                        ]
                                                                                    }
                                                                                />
                                                                            </td>
                                                                        ),
                                                                    )}

                                                                    {hasRecordActions && (
                                                                        <td className="fi-ta-cell">
                                                                            <div
                                                                                className={classNames(
                                                                                    'fi-ta-actions',
                                                                                    table.recordActionsAlignment,
                                                                                )}
                                                                            >
                                                                                {record.actions.map(
                                                                                    (
                                                                                        action,
                                                                                    ) => (
                                                                                        <Action
                                                                                            key={
                                                                                                action.key ??
                                                                                                action.type
                                                                                            }
                                                                                            node={
                                                                                                action
                                                                                            }
                                                                                        />
                                                                                    ),
                                                                                )}
                                                                            </div>
                                                                        </td>
                                                                    )}
                                                                </tr>
                                                            )}
                                                        </SortableItem>
                                                    )}
                                                </Fragment>
                                            ))}
                                        </SortableList>
                                        {(table.summaryRows ?? []).map(
                                            (row, index) => (
                                                <SummaryRow
                                                    key={`summary-${index}`}
                                                    row={row}
                                                    hasSelection={
                                                        isSelectionEnabled ||
                                                        isReordering
                                                    }
                                                    hasRecordActions={
                                                        hasRecordActions
                                                    }
                                                />
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            ) : (
                                <EmptyState emptyState={table.emptyState} />
                            )}
                        </div>

                        {table.pagination && (
                            <Pagination
                                pagination={table.pagination}
                                icons={table.iconKeys}
                                onPage={(page) =>
                                    visit(
                                        {
                                            [table.queryString.page]:
                                                page > 1 ? page : null,
                                        },
                                        false,
                                    )
                                }
                                onPerPage={(perPage) =>
                                    visit({
                                        [table.queryString.perPage ??
                                        'perPage']: perPage,
                                    })
                                }
                            />
                        )}
                    </div>
                </div>
            </div>
        </TableContext.Provider>
    )
}

function ColumnHeader({
    column,
    icons,
    onSort,
}: {
    column: ColumnNode
    icons: TableNode['iconKeys']
    onSort: (sort: string | null) => void
}) {
    const ariaSort = column.isSortable
        ? column.sortDirection === 'asc'
            ? 'ascending'
            : column.sortDirection === 'desc'
              ? 'descending'
              : 'none'
        : undefined

    // The label, with the column's header tooltip, as the Blade header cell renders it.
    const label = isFilled(column.headerTooltip) ? (
        <Tooltip
            content={column.headerTooltip}
            render={
                <span
                    className="fi-ta-header-cell-tooltip"
                    {...textProps(column.label)}
                />
            }
        />
    ) : column.label && typeof column.label === 'object' ? (
        <span {...textProps(column.label)} />
    ) : (
        column.label
    )

    return (
        <th
            scope="col"
            aria-sort={ariaSort}
            className={column.attributes.class ?? undefined}
            style={parseStyle(column.attributes.style)}
        >
            {column.isSortable ? (
                <button
                    type="button"
                    className="fi-ta-header-cell-sort-btn"
                    onClick={() => onSort(column.nextSort)}
                >
                    {label}
                    <Icon
                        icon={
                            column.sortDirection === 'asc'
                                ? icons.sortAsc
                                : column.sortDirection === 'desc'
                                  ? icons.sortDesc
                                  : icons.sort
                        }
                    />
                </button>
            ) : (
                label
            )}
        </th>
    )
}

function SearchField({
    search,
    onSearch,
}: {
    search: TableNode['search']
    onSearch: (value: string) => void
}) {
    const [value, setValue] = useState(search.value ?? '')
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
    const lastSearched = useRef(search.value ?? '')

    // A visit that changes the search elsewhere (such as the browser's back button) updates the field.
    useEffect(() => {
        lastSearched.current = search.value ?? ''
        setValue(search.value ?? '')
    }, [search.value])

    useEffect(
        () => () => {
            if (timeout.current) {
                clearTimeout(timeout.current)
            }
        },
        [],
    )

    const searchFor = (nextValue: string) => {
        if (nextValue === lastSearched.current) {
            return
        }

        lastSearched.current = nextValue
        onSearch(nextValue)
    }

    const onChange = (event: ChangeEvent<HTMLInputElement>) => {
        const nextValue = event.target.value
        setValue(nextValue)

        if (search.isOnBlur) {
            return
        }

        if (timeout.current) {
            clearTimeout(timeout.current)
        }

        timeout.current = setTimeout(
            () => searchFor(nextValue),
            search.debounce,
        )
    }

    return (
        <div className="fi-ta-search-field">
            <label className="fi-sr-only" htmlFor="fi-ta-search-input">
                {search.label}
            </label>
            <div className="fi-input-wrp">
                <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                    <Icon icon={search.icon} />
                </div>
                <div className="fi-input-wrp-content-ctn">
                    <input
                        id="fi-ta-search-input"
                        type="search"
                        autoComplete="off"
                        maxLength={1000}
                        placeholder={search.placeholder}
                        className="fi-input fi-input-has-inline-prefix"
                        value={value}
                        onChange={onChange}
                        onBlur={() => search.isOnBlur && searchFor(value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault()
                                searchFor(value)
                            }
                        }}
                    />
                </div>
            </div>
        </div>
    )
}

/**
 * The store an embedded table's filters form is bound to: its own, seeded from the filters the table was
 * loaded with, so the filters of a relation manager or a widget do not share the page table's state path. They
 * are sent in the query string under the table's prefix when applied, never in the page's form state.
 */
function FiltersScope({
    filters,
    isScoped,
    children,
}: {
    filters: NonNullable<TableNode['filters']>
    isScoped: boolean
    children: ReactNode
}) {
    const page = usePage()
    const store = useMemo(
        () => createFormStore({ [filters.statePath]: filters.state ?? {} }),
        [],
    )

    useEffect(() => {
        store.set(filters.statePath, filters.state ?? {})
    }, [filters.state])

    const context = useMemo(
        () => ({
            ...page,
            store,
            errors: {},
            setState: (statePath: string, value: unknown) =>
                store.set(statePath, value),
            refreshSchema: () => {},
        }),
        [page, store],
    )

    if (!isScoped) {
        return <>{children}</>
    }

    return (
        <PageContext.Provider value={context}>{children}</PageContext.Provider>
    )
}

/**
 * The filters dropdown, whose form is bound to the page's store at the table's filters state path
 * (`tableDeferredFilters` when filters are deferred). Applying sends the form's state as the `filters`
 * query string parameter; resetting removes it.
 */
function FiltersDropdown({
    filters,
    onApply,
}: {
    filters: NonNullable<TableNode['filters']>
    onApply: (state: Record<string, unknown> | null) => void
}) {
    const { store } = usePage()
    const [isOpen, setIsOpen] = useState(false)
    const trigger = filters.triggerAction

    const apply = () => {
        setIsOpen(false)
        onApply(
            (store.get(filters.statePath) as Record<string, unknown>) ?? null,
        )
    }

    const reset = () => {
        setIsOpen(false)
        onApply(null)
    }

    return (
        <div className="fi-dropdown fi-ta-filters-dropdown">
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div className="fi-dropdown-trigger">
                    <PopoverTrigger
                        type="button"
                        title={plainText(trigger.label)}
                        aria-label={plainText(trigger.label)}
                        className={trigger.attributes.class ?? undefined}
                    >
                        <Icon icon={trigger.icon} />
                        {isFilled(trigger.badge) && (
                            <div className="fi-icon-btn-badge-ctn">
                                <span
                                    className={trigger.badgeClass ?? 'fi-badge'}
                                    {...textProps(trigger.badge)}
                                />
                            </div>
                        )}
                    </PopoverTrigger>
                </div>

                <PopoverContent
                    side="bottom"
                    align="end"
                    sideOffset={8}
                    className={classNames(
                        'fi-dropdown-panel',
                        filters.widthClass,
                    )}
                >
                    <div className="fi-ta-filters">
                        <div className="fi-ta-filters-header">
                            <h2 className="fi-ta-filters-heading">
                                {filters.heading}
                            </h2>
                            {filters.resetAction && (
                                <div>
                                    <Action
                                        node={filters.resetAction}
                                        onClick={reset}
                                    />
                                </div>
                            )}
                        </div>

                        <Schema schema={filters.schema} />

                        {filters.applyAction && (
                            <div className="fi-ta-filters-actions-ctn">
                                <Action
                                    node={filters.applyAction}
                                    onClick={apply}
                                />
                            </div>
                        )}
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    )
}

function EmptyState({ emptyState }: { emptyState: TableNode['emptyState'] }) {
    return (
        <div className="fi-ta-empty-state" role="status">
            <div className="fi-ta-empty-state-content">
                <div className="fi-ta-empty-state-icon-bg">
                    <Icon icon={emptyState.icon} size="lg" />
                </div>

                <h2
                    className="fi-ta-empty-state-heading"
                    {...textProps(emptyState.heading)}
                />

                {isFilled(emptyState.description) && (
                    <p
                        className="fi-ta-empty-state-description"
                        {...textProps(emptyState.description)}
                    />
                )}

                {emptyState.actions.length > 0 && (
                    <div className="fi-ta-actions fi-align-center fi-wrapped">
                        {emptyState.actions.map((action) => (
                            <Action
                                key={action.key ?? action.type}
                                node={action}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

function Pagination({
    pagination,
    icons,
    onPage,
    onPerPage,
}: {
    pagination: PaginationNode
    icons: TableNode['iconKeys']
    onPage: (page: number) => void
    onPerPage: (perPage: string) => void
}) {
    const perPageSelect = (
        <select
            className="fi-select-input"
            value={String(pagination.perPage)}
            onChange={(event) => onPerPage(event.target.value)}
        >
            {pagination.perPageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    )

    return (
        <nav aria-label={pagination.label} className="fi-pagination">
            {!pagination.onFirstPage && (
                <button
                    type="button"
                    rel="prev"
                    className={classNames(
                        pagination.buttonClass,
                        'fi-pagination-previous-btn',
                    )}
                    onClick={() => onPage(pagination.currentPage - 1)}
                >
                    <span>{pagination.previousLabel}</span>
                </button>
            )}

            {pagination.overview && (
                <span className="fi-pagination-overview">
                    {pagination.overview}
                </span>
            )}

            {pagination.perPageOptions.length > 1 && (
                <div className="fi-pagination-records-per-page-select-ctn">
                    <label className="fi-pagination-records-per-page-select fi-compact">
                        <div className="fi-input-wrp">
                            <div className="fi-input-wrp-content-ctn">
                                {perPageSelect}
                            </div>
                        </div>
                        <span className="fi-sr-only">
                            {pagination.perPageLabel}
                        </span>
                    </label>

                    <label className="fi-pagination-records-per-page-select">
                        <div className="fi-input-wrp">
                            <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label">
                                <span className="fi-input-wrp-label">
                                    {pagination.perPageLabel}
                                </span>
                            </div>
                            <div className="fi-input-wrp-content-ctn">
                                {perPageSelect}
                            </div>
                        </div>
                    </label>
                </div>
            )}

            {pagination.hasMorePages && (
                <button
                    type="button"
                    rel="next"
                    className={classNames(
                        pagination.buttonClass,
                        'fi-pagination-next-btn',
                    )}
                    onClick={() => onPage(pagination.currentPage + 1)}
                >
                    <span>{pagination.nextLabel}</span>
                </button>
            )}

            {pagination.hasPages && (
                <ol className="fi-pagination-items">
                    {!pagination.onFirstPage && (
                        <PaginationItem
                            ariaLabel={pagination.previousLabel}
                            icon={icons.previous}
                            rel="prev"
                            onClick={() => onPage(pagination.currentPage - 1)}
                        />
                    )}

                    {pagination.pages.map((page, index) =>
                        page.page === null ? (
                            <PaginationItem
                                key={`separator-${index}`}
                                label={page.label}
                                isDisabled
                            />
                        ) : (
                            <PaginationItem
                                key={page.page}
                                label={page.label}
                                ariaLabel={page.ariaLabel}
                                isActive={page.isActive}
                                onClick={() => onPage(page.page as number)}
                            />
                        ),
                    )}

                    {pagination.hasMorePages && (
                        <PaginationItem
                            ariaLabel={pagination.nextLabel}
                            icon={icons.next}
                            rel="next"
                            onClick={() => onPage(pagination.currentPage + 1)}
                        />
                    )}
                </ol>
            )}
        </nav>
    )
}

function PaginationItem({
    label,
    ariaLabel,
    icon,
    rel,
    isActive = false,
    isDisabled = false,
    onClick,
}: {
    label?: string
    ariaLabel?: string
    icon?: string | null
    rel?: string
    isActive?: boolean
    isDisabled?: boolean
    onClick?: () => void
}) {
    return (
        <li
            className={classNames('fi-pagination-item', {
                'fi-disabled': isDisabled,
                'fi-active': isActive,
            })}
        >
            <button
                type="button"
                rel={rel}
                aria-label={ariaLabel}
                aria-current={isActive ? 'page' : undefined}
                aria-hidden={isDisabled ? true : undefined}
                disabled={isDisabled}
                className="fi-pagination-item-btn"
                onClick={onClick}
            >
                {icon && <Icon icon={icon} />}
                {label !== undefined && (
                    <span className="fi-pagination-item-label">{label}</span>
                )}
            </button>
        </li>
    )
}

export const tableComponents = {
    ...layoutColumnComponents,
    'Filament\\Schemas\\Components\\EmbeddedTable': EmbeddedTable,
    'filament-schemas::components.livewire': EmbeddedComponent,
    'filament-widgets::stats-overview-widget.stat': Stat,
    'Filament\\Schemas\\Components\\RenderHook': RenderHook,
}
