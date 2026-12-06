import { Link } from '@inertiajs/react'
import { Fragment, useState, type ComponentType, type ReactNode } from 'react'
import type { ComponentNode } from '../../../core/types.ts'
import { usePage } from '../../context.tsx'
import {
    resolveComponent,
    type FilamentComponentProps,
} from '../../registry.tsx'
import { classNames, isFilled, parseStyle } from '../../utilities.tsx'
import {
    SortableItem,
    SortableList,
    type SortableItemState,
    type SortableListProps,
} from '../../sortable.tsx'
import { Action } from '../actions/action.tsx'
import { Icon } from '../icon.tsx'
import { MissingView } from '../missing.tsx'
import { Cell } from './cell.tsx'
import type { CellNode, ColumnNode } from './columns.tsx'
import type { GroupHeaderNode } from './table-structure.tsx'

type Attributes = { class: string | null; style: string | null }

export type LayoutColumnNode = {
    kind: 'column'
    name: string
    wrapper: Attributes | null
    cell: CellNode
}

export type LayoutComponentNode = {
    kind: 'layout'
    type: string
    wrapper: Attributes | null
    attributes: Attributes
    components: LayoutNode[]
}

export type LayoutNode = LayoutColumnNode | LayoutComponentNode

export type ColumnsLayoutNode = {
    content: Attributes
    label: string
    recordActionsClass: string
    collapseIcon: string | null
    sorting: {
        options: Array<{ value: string; label: string }>
        defaultLabel: string
        columnLabel: string
        directionLabel: string
        ascLabel: string
        descLabel: string
    } | null
}

export type LayoutRecordNode = {
    key: string
    class: string
    isSelectable: boolean
    checkboxLabel: string
    layout?: LayoutNode[]
    collapsible?: {
        isCollapsed: boolean
        label: string
        node: LayoutComponentNode
    } | null
    url?: string | null
    shouldOpenUrlInNewTab?: boolean
    action?: ComponentNode['mount'] | null
    actions: ComponentNode[]
    groupTitle?: string | null
    groupHeader?: GroupHeaderNode | null
}

/**
 * The element of a columns layout component (`Split`, `Stack`, `Panel`, `Grid`), as their `toEmbeddedHtml()` renders
 * it, registered under their class names: their own element (`fi-ta-split`, `fi-ta-stack`, `fi-ta-panel`,
 * `fi-ta-grid` with the classes computed on the server) around their components.
 */
export function LayoutComponent({
    node,
    children,
}: FilamentComponentProps & { children?: ReactNode }) {
    const attributes = node.props.attributes as Attributes

    return (
        <div
            className={attributes.class ?? undefined}
            style={parseStyle(attributes.style)}
        >
            {children}
        </div>
    )
}

/**
 * A node of a record's columns layout: a layout component, looked up by its type (a `View` layout component shows
 * the "not available" placeholder until a component is registered under its view), or a column's cell, each inside
 * the element that places it in its parent, as `renderInLayout()` does.
 */
export function LayoutNodeView({
    node,
    columns,
}: {
    node: LayoutNode
    columns: Record<string, ColumnNode>
}) {
    if (node.kind === 'column') {
        const column = columns[node.name]

        if (!column) {
            return null
        }

        return (
            <Cell
                cell={node.cell}
                column={column}
                className={node.wrapper?.class}
                style={parseStyle(node.wrapper?.style)}
            />
        )
    }

    const LayoutType = resolveComponent(node.type) as ComponentType<
        FilamentComponentProps & { children?: ReactNode }
    > | null

    const content = LayoutType ? (
        <LayoutType
            node={{
                type: node.type,
                kind: 'layout',
                key: null,
                statePath: null,
                visibility: null,
                props: { attributes: node.attributes },
                schemas: {},
            }}
        >
            {node.components.map((child, index) => (
                <LayoutNodeView key={index} node={child} columns={columns} />
            ))}
        </LayoutType>
    ) : (
        <MissingView view={node.type} />
    )

    if (!node.wrapper) {
        return content
    }

    return (
        <div
            className={node.wrapper.class ?? undefined}
            style={parseStyle(node.wrapper.style)}
        >
            {content}
        </div>
    )
}

/**
 * The header above the records of a table with a columns layout (`generateContentHeaderHtml()`): the page checkbox
 * and the sorting settings, a column select and a direction select that visit the table with its `sort` parameter.
 */
export function ContentHeader({
    layout,
    sort,
    pageCheckbox,
    onSort,
}: {
    layout: ColumnsLayoutNode
    sort: { column: string | null; direction: string | null }
    pageCheckbox: ReactNode
    onSort: (sort: string | null) => void
}) {
    const sorting = layout.sorting

    if (!sorting && !pageCheckbox) {
        return null
    }

    return (
        <div className="fi-ta-content-header">
            {pageCheckbox}

            {sorting && (
                <div className="fi-ta-sorting-settings">
                    <label>
                        <div className="fi-input-wrp">
                            <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label">
                                <span className="fi-input-wrp-label">
                                    {sorting.columnLabel}
                                </span>
                            </div>
                            <div className="fi-input-wrp-content-ctn">
                                <select
                                    className="fi-select-input"
                                    value={sort.column ?? ''}
                                    onChange={(event) =>
                                        onSort(
                                            event.target.value
                                                ? `${event.target.value}:${sort.direction ?? 'asc'}`
                                                : null,
                                        )
                                    }
                                >
                                    <option value="">
                                        {sorting.defaultLabel}
                                    </option>
                                    {sorting.options.map((option) => (
                                        <option
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </label>

                    {sort.column && (
                        <label>
                            <span className="fi-sr-only">
                                {sorting.directionLabel}
                            </span>
                            <div className="fi-input-wrp">
                                <div className="fi-input-wrp-content-ctn">
                                    <select
                                        className="fi-select-input"
                                        value={sort.direction ?? 'asc'}
                                        onChange={(event) =>
                                            onSort(
                                                `${sort.column}:${event.target.value}`,
                                            )
                                        }
                                    >
                                        <option value="asc">
                                            {sorting.ascLabel}
                                        </option>
                                        <option value="desc">
                                            {sorting.descLabel}
                                        </option>
                                    </select>
                                </div>
                            </div>
                        </label>
                    )}
                </div>
            )}
        </div>
    )
}

/**
 * A group's header in a table with a columns layout (`generateGridGroupHeaderHtml()`), a list item rather than a row.
 */
export function GridGroupHeader({
    header,
    collapseIcon,
    isCollapsed,
    onToggle,
    checkbox,
}: {
    header: GroupHeaderNode
    collapseIcon: string | null
    isCollapsed: boolean
    onToggle: () => void
    checkbox?: ReactNode
}) {
    const Heading = header.headingTag as 'h2'
    const hasHeader =
        isFilled(header.title) ||
        isFilled(header.label) ||
        isFilled(header.description) ||
        header.isCollapsible ||
        Boolean(checkbox)

    return (
        <div
            role="listitem"
            aria-hidden={hasHeader ? undefined : true}
            className={classNames('fi-ta-group-header', {
                'fi-collapsible': header.isCollapsible,
                'fi-collapsed': header.isCollapsible && isCollapsed,
            })}
            onClick={(event) => {
                if (
                    header.isCollapsible &&
                    !(event.target as HTMLElement).closest(
                        '.fi-ta-group-checkbox',
                    )
                ) {
                    onToggle()
                }
            }}
        >
            {checkbox}

            <div>
                <Heading className="fi-ta-group-heading">
                    {header.label ? `${header.label}: ` : ''}
                    {header.title}
                </Heading>
                {header.description && (
                    <p className="fi-ta-group-description">
                        {header.description}
                    </p>
                )}
            </div>

            {header.isCollapsible && (
                <button
                    type="button"
                    aria-label={
                        header.label
                            ? `${header.label}: ${header.title}`
                            : (header.title ?? undefined)
                    }
                    aria-expanded={!isCollapsed}
                    className="fi-icon-btn fi-size-sm"
                >
                    <Icon icon={collapseIcon} size="sm" />
                </button>
            )}
        </div>
    )
}

/**
 * A record of a table with a columns layout (`generateGridRecordHtml()`): the selection checkbox (or, while
 * reordering, the slot the reorder handle takes), the layout inside the record's link, action button or `div`, the
 * collapsible layout below it, the record actions, and the button that collapses the collapsible layout.
 */
export function GridRecord({
    record,
    layout,
    columns,
    isSelected,
    isGroupCollapsed,
    isReordering,
    reorderControls,
    sortable,
    onToggleSelected,
}: {
    record: LayoutRecordNode
    layout: ColumnsLayoutNode
    columns: Record<string, ColumnNode>
    isSelected: boolean
    isGroupCollapsed: boolean
    isReordering: boolean
    reorderControls?: ReactNode
    sortable?: SortableItemState
    onToggleSelected: () => void
}) {
    const { mountAction } = usePage()
    const collapsible = isReordering ? null : (record.collapsible ?? null)
    const [isCollapsed, setIsCollapsed] = useState(
        collapsible?.isCollapsed ?? true,
    )

    const nodes = (record.layout ?? []).map((node, index) => (
        <LayoutNodeView key={index} node={node} columns={columns} />
    ))

    let content: ReactNode

    if (record.url) {
        content = record.shouldOpenUrlInNewTab ? (
            <a
                href={record.url}
                target="_blank"
                rel="noopener noreferrer"
                className="fi-ta-record-content"
            >
                {nodes}
            </a>
        ) : (
            <Link href={record.url} className="fi-ta-record-content">
                {nodes}
            </Link>
        )
    } else if (record.action) {
        const action = record.action

        content = (
            <button
                type="button"
                className="fi-ta-record-content"
                onClick={() => mountAction(action, true)}
            >
                {nodes}
            </button>
        )
    } else {
        content = <div className="fi-ta-record-content">{nodes}</div>
    }

    return (
        <div
            ref={sortable?.itemRef}
            style={sortable?.itemStyle}
            {...sortable?.pointerListeners}
            role="listitem"
            data-sortable-item={isReordering ? record.key : undefined}
            className={classNames(record.class, {
                'fi-sortable-ghost': Boolean(sortable?.isDragging),
                'fi-ta-record-with-content-prefix':
                    isReordering || record.isSelectable,
                'fi-ta-record-with-content-suffix': Boolean(collapsible),
                'fi-ta-record-collapsed': Boolean(collapsible) && isCollapsed,
                'fi-collapsed': isGroupCollapsed,
                'fi-selected': record.isSelectable && isSelected,
            })}
        >
            {isReordering
                ? reorderControls
                : record.isSelectable && (
                      <input
                          type="checkbox"
                          autoComplete="off"
                          aria-label={record.checkboxLabel}
                          value={record.key}
                          className="fi-ta-record-checkbox fi-checkbox-input"
                          checked={isSelected}
                          onChange={onToggleSelected}
                      />
                  )}

            <div className="fi-ta-record-content-ctn">
                <div>
                    {content}

                    {collapsible && !isCollapsed && (
                        <div className="fi-ta-record-content fi-collapsible">
                            <LayoutNodeView
                                node={collapsible.node}
                                columns={columns}
                            />
                        </div>
                    )}
                </div>

                {record.actions.length > 0 && !isReordering && (
                    <div className={layout.recordActionsClass}>
                        {record.actions.map((action, index) => (
                            <Action key={action.key ?? index} node={action} />
                        ))}
                    </div>
                )}
            </div>

            {collapsible && (
                <button
                    type="button"
                    aria-label={collapsible.label}
                    aria-expanded={!isCollapsed}
                    className="fi-ta-record-collapse-btn fi-icon-btn"
                    onClick={() => setIsCollapsed(!isCollapsed)}
                >
                    <Icon icon={layout.collapseIcon} />
                </button>
            )}
        </div>
    )
}

/**
 * The records of a table with a columns layout (`generateGridRecordsHtml()`): a list with the content grid, each
 * group's header before its first record.
 */
export function GridRecords({
    layout,
    records,
    columns,
    selected,
    collapsedGroups,
    collapseIcon,
    isGroupsOnly,
    isGroupCollapsible,
    isReordering,
    renderReorderControls,
    renderGroupCheckbox,
    onToggleRecord,
    sortableList,
}: {
    layout: ColumnsLayoutNode
    records: LayoutRecordNode[]
    columns: ColumnNode[]
    selected: string[]
    collapsedGroups: {
        isCollapsed: (title: string | null) => boolean
        toggle: (title: string | null) => void
    }
    collapseIcon: string | null
    isGroupsOnly: boolean
    isGroupCollapsible: boolean
    isReordering: boolean
    renderReorderControls?: (
        record: LayoutRecordNode,
        index: number,
        sortable: SortableItemState,
    ) => ReactNode
    renderGroupCheckbox?: (record: LayoutRecordNode) => ReactNode
    onToggleRecord: (key: string) => void
    sortableList?: Omit<SortableListProps, 'children'>
}) {
    const columnsByName = Object.fromEntries(
        columns.map((column) => [column.name, column]),
    )

    return (
        <div
            role="list"
            aria-label={layout.label}
            className={layout.content.class ?? undefined}
            style={parseStyle(layout.content.style)}
        >
            <SortableList
                ids={records.map((record) => record.key)}
                isEnabled={false}
                onReorder={() => {}}
                {...sortableList}
            >
                {records.map((record, index) => (
                    <Fragment key={record.key}>
                        {record.groupHeader && (
                            <GridGroupHeader
                                header={record.groupHeader}
                                collapseIcon={collapseIcon}
                                isCollapsed={collapsedGroups.isCollapsed(
                                    record.groupTitle ?? null,
                                )}
                                onToggle={() =>
                                    collapsedGroups.toggle(
                                        record.groupTitle ?? null,
                                    )
                                }
                                checkbox={renderGroupCheckbox?.(record)}
                            />
                        )}
                        {!isGroupsOnly && (
                            <SortableItem id={record.key}>
                                {(sortable) => (
                                    <GridRecord
                                        sortable={sortable}
                                        record={record}
                                        layout={layout}
                                        columns={columnsByName}
                                        isSelected={selected.includes(
                                            record.key,
                                        )}
                                        isGroupCollapsed={
                                            isGroupCollapsible &&
                                            collapsedGroups.isCollapsed(
                                                record.groupTitle ?? null,
                                            )
                                        }
                                        isReordering={isReordering}
                                        reorderControls={renderReorderControls?.(
                                            record,
                                            index,
                                            sortable,
                                        )}
                                        onToggleSelected={() =>
                                            onToggleRecord(record.key)
                                        }
                                    />
                                )}
                            </SortableItem>
                        )}
                    </Fragment>
                ))}
            </SortableList>
        </div>
    )
}

export const layoutColumnComponents = {
    'Filament\\Tables\\Columns\\Layout\\Grid': LayoutComponent,
    'Filament\\Tables\\Columns\\Layout\\Panel': LayoutComponent,
    'Filament\\Tables\\Columns\\Layout\\Split': LayoutComponent,
    'Filament\\Tables\\Columns\\Layout\\Stack': LayoutComponent,
}
