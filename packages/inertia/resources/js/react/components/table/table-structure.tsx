import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { requestPageData } from '../../../core/http.ts'
import type {
    ComponentNode,
    HtmlAttributes,
    Text,
} from '../../../core/types.ts'
import { resolveComponent } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    plainText,
    textProps,
} from '../../utilities.tsx'
import { Action } from '../actions/action.tsx'
import { Icon } from '../icon.tsx'
import { MissingView } from '../missing.tsx'

/** A cell of the grouped header row (`Table::getFrontendColumnGroups()`). */
export type ColumnGroupCell = {
    label: Text
    colspan: number
    class: string | null
    style: string | null
}

/** A summarizer's data (`Summarizer::toFrontendArray()`). */
export type SummarizerNode = {
    type: string
    attributes?: HtmlAttributes
    label?: string | null
    labelClass?: string
    value?: Text
    from?: string | null
    to?: string | null
    items?: Array<
        | string
        | { count: number; icon: string | null; attributes: HtmlAttributes }
    >
    isBulleted?: boolean
}

export type SummaryRowNode = {
    class: string
    cells: Array<{
        tag: 'th' | 'td'
        class: string
        colspan: number
        heading: string | null
        summarizers: SummarizerNode[]
    }>
}

export type GroupHeaderNode = {
    key: string | null
    title: string | null
    label: string | null
    description: string | null
    isCollapsible: boolean
    headingTag: string
    checkbox?: {
        label: string
        recordKeys: string[]
        isDisabled: boolean
    } | null
}

/**
 * The checkbox of a group's header (`generateGroupCheckboxHtml()`): checked when every selectable record of the group
 * is selected (on any page), indeterminate when some are, and selecting or deselecting all of them when clicked.
 */
export function GroupCheckbox({
    checkbox,
    selected,
    onChange,
}: {
    checkbox: NonNullable<GroupHeaderNode['checkbox']>
    selected: string[]
    onChange: (selected: string[]) => void
}) {
    const ref = useRef<HTMLInputElement>(null)
    const selectedCount = checkbox.recordKeys.filter((key) =>
        selected.includes(key),
    ).length
    const isChecked =
        checkbox.recordKeys.length > 0 &&
        selectedCount === checkbox.recordKeys.length

    useEffect(() => {
        if (ref.current) {
            ref.current.indeterminate = selectedCount > 0 && !isChecked
        }
    }, [selectedCount, isChecked])

    return (
        <input
            ref={ref}
            type="checkbox"
            autoComplete="off"
            aria-label={checkbox.label}
            className="fi-ta-group-checkbox fi-checkbox-input"
            disabled={checkbox.isDisabled || checkbox.recordKeys.length === 0}
            checked={isChecked}
            onChange={() =>
                onChange(
                    isChecked
                        ? selected.filter(
                              (key) => !checkbox.recordKeys.includes(key),
                          )
                        : [...new Set([...selected, ...checkbox.recordKeys])],
                )
            }
        />
    )
}

export type GroupingNode = {
    isSettingsVisible: boolean
    isInDropdownOnDesktop: boolean
    isDirectionHidden: boolean
    areCollapsedByDefault: boolean
    isGroupsOnly: boolean
    isCollapsible: boolean
    group: string | null
    direction: 'asc' | 'desc'
    options: Array<{ value: string; label: string }>
    triggerAction: ComponentNode & {
        attributes: HtmlAttributes
        icon: string | null
        label: Text
    }
    labels: { group: string; direction: string; asc: string; desc: string }
    collapseIcon: string | null
}

type ColumnStateItem = {
    type: 'column' | 'group'
    name: string
    label: string
    isHidden: boolean
    isToggled: boolean
    isToggleable: boolean
    isToggledHiddenByDefault: boolean | null
    columns?: ColumnStateItem[]
}

export type ColumnManagerNode = {
    state: ColumnStateItem[]
    hasToggleableColumns: boolean
    heading: string
    headingTag: string
    resetLabel: string
    resetClass: string
    isResetInFooter: boolean
    resetButtonClass: string
    triggerAction: ComponentNode & {
        attributes: HtmlAttributes
        icon: string | null
        label: Text
    }
    applyAction: ComponentNode | null
    grid: HtmlAttributes
    widthClass: string
    maxHeight: string | null
}

/**
 * The grouped header row, as `generateColumnGroupsHtml()` renders it, with empty cells for the selection and
 * record action columns.
 */
export function ColumnGroupsRow({
    cells,
    hasSelection,
    hasRecordActions,
}: {
    cells: ColumnGroupCell[]
    hasSelection: boolean
    hasRecordActions: boolean
}) {
    return (
        <tr className="fi-ta-table-head-groups-row">
            {hasSelection && <th />}
            {cells.map((cell, index) =>
                cell.colspan > 1 || isFilled(cell.label) ? (
                    <th
                        key={index}
                        colSpan={cell.colspan}
                        scope="colgroup"
                        className={cell.class ?? undefined}
                        style={parseStyle(cell.style)}
                        {...textProps(cell.label)}
                    />
                ) : (
                    <th key={index} />
                ),
            )}
            {hasRecordActions && <th />}
        </tr>
    )
}

/**
 * A summarizer, with the markup of its `toEmbeddedHtml()`.
 */
function Summarizer({ summarizer }: { summarizer: SummarizerNode }) {
    if (!['text', 'range', 'values', 'icon-count'].includes(summarizer.type)) {
        const Custom = resolveComponent(summarizer.type)

        return Custom ? (
            <Custom
                node={{
                    type: summarizer.type,
                    key: null,
                    statePath: null,
                    visibility: null,
                    props: summarizer,
                    schemas: {},
                }}
            />
        ) : (
            <MissingView view={summarizer.type} />
        )
    }

    const label = summarizer.label ? (
        <span className={summarizer.labelClass}>{summarizer.label}</span>
    ) : null

    return (
        <div
            className={summarizer.attributes?.class ?? undefined}
            style={parseStyle(summarizer.attributes?.style)}
        >
            {label}
            {summarizer.type === 'text' && (
                <span {...textProps(summarizer.value)} />
            )}
            {summarizer.type === 'range' &&
                (summarizer.from || summarizer.to) && (
                    <span>
                        {summarizer.from}
                        {summarizer.from && summarizer.to ? ' - ' : ''}
                        {summarizer.to}
                    </span>
                )}
            {summarizer.type === 'values' &&
                (summarizer.items?.length ?? 0) > 0 && (
                    <ul
                        className={
                            summarizer.isBulleted ? 'fi-bulleted' : undefined
                        }
                    >
                        {summarizer.items!.map((item, index) => (
                            <li key={index}>{item as string}</li>
                        ))}
                    </ul>
                )}
            {summarizer.type === 'icon-count' &&
                (summarizer.items?.length ?? 0) > 0 && (
                    <ul>
                        {summarizer.items!.map((item, index) => {
                            const entry = item as {
                                count: number
                                icon: string | null
                                attributes: HtmlAttributes
                            }

                            return (
                                <li key={index}>
                                    <span>{entry.count}</span>
                                    <Icon
                                        icon={entry.icon}
                                        size="lg"
                                        className={entry.attributes.class}
                                        style={entry.attributes.style}
                                    />
                                </li>
                            )
                        })}
                    </ul>
                )}
        </div>
    )
}

/**
 * A summary row (`generateSummaryRowHtml()`), with empty cells for the selection and record action columns.
 */
export function SummaryRow({
    row,
    hasSelection,
    hasRecordActions,
}: {
    row: SummaryRowNode
    hasSelection: boolean
    hasRecordActions: boolean
}) {
    return (
        <tr className={row.class}>
            {hasSelection && <td />}
            {row.cells.map((cell, index) => {
                const Tag = cell.tag

                return (
                    <Tag
                        key={index}
                        scope={cell.heading !== null ? 'row' : undefined}
                        colSpan={cell.colspan > 1 ? cell.colspan : undefined}
                        className={cell.class}
                    >
                        {cell.heading}
                        {cell.summarizers.map((summarizer, summarizerIndex) => (
                            <Summarizer
                                key={summarizerIndex}
                                summarizer={summarizer}
                            />
                        ))}
                    </Tag>
                )
            })}
            {hasRecordActions && <td />}
        </tr>
    )
}

/**
 * A group's header row (`generateTableGroupHeaderHtml()`): the heading (prefixed with the grouping's label when
 * it asks for it), the description, and the collapse button of a collapsible group.
 */
export function GroupHeaderRow({
    header,
    colSpan,
    hasSelection,
    collapseIcon,
    isCollapsed,
    onToggle,
    checkbox,
}: {
    header: GroupHeaderNode
    colSpan: number
    hasSelection: boolean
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
        header.isCollapsible

    return (
        <tr
            aria-hidden={hasHeader || checkbox ? undefined : true}
            className={classNames('fi-ta-row fi-ta-group-header-row', {
                'fi-ta-group-header-row-with-selection': Boolean(checkbox),
            })}
        >
            {hasSelection && (
                <td className="fi-ta-cell fi-ta-group-selection-cell">
                    {checkbox}
                </td>
            )}
            <td colSpan={colSpan} className="fi-ta-group-header-cell">
                <div
                    className={classNames('fi-ta-group-header', {
                        'fi-collapsible': header.isCollapsible,
                        'fi-collapsed': header.isCollapsible && isCollapsed,
                    })}
                    onClick={header.isCollapsible ? onToggle : undefined}
                >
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
            </td>
        </tr>
    )
}

/**
 * The grouping settings (`generateGroupingSettingsHtml()`): a dropdown with the group and direction selects, and
 * the same selects inline on desktop unless they are kept in the dropdown. Choosing visits the table with the
 * `group` query string parameter (`status:desc`, or `none`).
 */
export function GroupingSettings({
    grouping,
    onChange,
}: {
    grouping: GroupingNode
    onChange: (value: string) => void
}) {
    const [isOpen, setIsOpen] = useState(false)
    const group = grouping.group ?? ''

    const change = (nextGroup: string, nextDirection: string) =>
        onChange(nextGroup ? `${nextGroup}:${nextDirection}` : 'none')

    const fields = (isInline: boolean) => (
        <div className="fi-ta-grouping-settings-fields">
            <label>
                {!isInline && <span>{grouping.labels.group}</span>}
                <div className="fi-input-wrp">
                    {isInline && (
                        <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label">
                            <span className="fi-input-wrp-label">
                                {grouping.labels.group}
                            </span>
                        </div>
                    )}
                    <div className="fi-input-wrp-content-ctn">
                        <select
                            className="fi-select-input"
                            value={group}
                            onChange={(event) =>
                                change(event.target.value, grouping.direction)
                            }
                        >
                            <option value="">-</option>
                            {grouping.options.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </label>

            {!grouping.isDirectionHidden && group && (
                <label>
                    <span className={isInline ? 'fi-sr-only' : undefined}>
                        {grouping.labels.direction}
                    </span>
                    <div className="fi-input-wrp">
                        <div className="fi-input-wrp-content-ctn">
                            <select
                                className="fi-select-input"
                                value={grouping.direction}
                                onChange={(event) =>
                                    change(group, event.target.value)
                                }
                            >
                                <option value="asc">
                                    {grouping.labels.asc}
                                </option>
                                <option value="desc">
                                    {grouping.labels.desc}
                                </option>
                            </select>
                        </div>
                    </div>
                </label>
            )}
        </div>
    )

    const trigger = grouping.triggerAction

    return (
        <div className="fi-ta-grouping-settings">
            <div
                className={classNames('fi-dropdown', {
                    'sm:fi-hidden': !grouping.isInDropdownOnDesktop,
                })}
            >
                <Popover open={isOpen} onOpenChange={setIsOpen}>
                    <div className="fi-dropdown-trigger">
                        <PopoverTrigger
                            type="button"
                            title={plainText(trigger.label)}
                            aria-label={plainText(trigger.label)}
                            className={trigger.attributes?.class ?? undefined}
                        >
                            <Icon icon={trigger.icon} />
                        </PopoverTrigger>
                    </div>
                    <PopoverContent
                        side="bottom"
                        align="start"
                        sideOffset={8}
                        className="fi-dropdown-panel fi-width-xs"
                    >
                        {fields(false)}
                    </PopoverContent>
                </Popover>
            </div>

            {!grouping.isInDropdownOnDesktop && fields(true)}
        </div>
    )
}

/**
 * Which groups are collapsed, as the `filamentTable` Alpine component keeps them: by group title, all collapsed
 * at first when `collapsedGroupsByDefault()`, reset when the grouping changes.
 */
export function useCollapsedGroups(
    grouping: GroupingNode | null,
    titles: Array<string | null>,
) {
    const initial = () =>
        new Set(
            grouping?.areCollapsedByDefault
                ? (titles.filter((title) => title !== null) as string[])
                : [],
        )
    const [collapsed, setCollapsed] = useState<Set<string>>(initial)

    useEffect(() => {
        setCollapsed(initial())
    }, [grouping?.group])

    return {
        isCollapsed: (title: string | null) =>
            title !== null && collapsed.has(title),
        toggle: (title: string | null) => {
            if (title === null) {
                return
            }

            setCollapsed((current) => {
                const next = new Set(current)

                if (next.has(title)) {
                    next.delete(title)
                } else {
                    next.add(title)
                }

                return next
            })
        },
    }
}

function updateItem(
    items: ColumnStateItem[],
    name: string,
    group: string | null,
    update: (item: ColumnStateItem) => ColumnStateItem,
): ColumnStateItem[] {
    return items.map((item) => {
        if (group === null) {
            return item.name === name ? update(item) : item
        }

        if (item.type !== 'group' || item.name !== group) {
            return item
        }

        return {
            ...item,
            columns: (item.columns ?? []).map((column) =>
                column.name === name ? update(column) : column,
            ),
        }
    })
}

/**
 * The column manager's dropdown (`generateColumnManagerHtml()`): a checkbox per column, and per group (checking
 * or unchecking its columns). Without an apply action each change is applied at once; with one, when it is
 * pressed. Applying posts the state to the page's `column-manager` endpoint, which keeps it in the session, and
 * the table is reloaded.
 */
export function ColumnManager({
    manager,
    host,
    onApplied,
}: {
    manager: ColumnManagerNode
    host: Record<string, string>
    onApplied: () => void
}) {
    const [isOpen, setIsOpen] = useState(false)
    const [state, setState] = useState<ColumnStateItem[]>(manager.state)
    const isLive = manager.applyAction === null

    useEffect(() => setState(manager.state), [manager.state])

    const send = async (body: Record<string, unknown>) => {
        await requestPageData('column-manager', {
            method: 'POST',
            body: { ...body, _table: host },
        })
        onApplied()
    }

    const apply = (nextState: ColumnStateItem[]) =>
        send({ _columns: nextState })

    const change = (nextState: ColumnStateItem[]) => {
        setState(nextState)

        if (isLive) {
            apply(nextState)
        }
    }

    const reset = () => {
        setIsOpen(false)
        send({ _reset: true })
    }

    const label = (item: ColumnStateItem, group: string | null): ReactNode => {
        const isGroup = item.type === 'group'
        const groupColumns = (item.columns ?? []).filter(
            (column) => !column.isHidden,
        )
        const checked = isGroup
            ? groupColumns.every((column) => column.isToggled)
            : item.isToggled
        const isDisabled = isGroup
            ? groupColumns.every((column) => !column.isToggleable)
            : !item.isToggleable

        return (
            <label className="fi-ta-col-manager-label">
                {manager.hasToggleableColumns && (
                    <input
                        type="checkbox"
                        className="fi-checkbox-input fi-valid"
                        checked={checked}
                        disabled={isDisabled}
                        ref={(element) => {
                            if (element && isGroup) {
                                element.indeterminate =
                                    !checked &&
                                    groupColumns.some(
                                        (column) => column.isToggled,
                                    )
                            }
                        }}
                        onChange={() =>
                            change(
                                isGroup
                                    ? updateItem(
                                          state,
                                          item.name,
                                          null,
                                          (groupItem) => ({
                                              ...groupItem,
                                              columns: (
                                                  groupItem.columns ?? []
                                              ).map((column) =>
                                                  column.isToggleable
                                                      ? {
                                                            ...column,
                                                            isToggled: !checked,
                                                        }
                                                      : column,
                                              ),
                                          }),
                                      )
                                    : updateItem(
                                          state,
                                          item.name,
                                          group,
                                          (column) => ({
                                              ...column,
                                              isToggled: !column.isToggled,
                                          }),
                                      ),
                            )
                        }
                    />
                )}{' '}
                <span dangerouslySetInnerHTML={{ __html: item.label }} />
            </label>
        )
    }

    const Heading = manager.headingTag as 'h3'
    const trigger = manager.triggerAction

    return (
        <div className="fi-dropdown fi-ta-col-manager-dropdown">
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div className="fi-dropdown-trigger">
                    <PopoverTrigger
                        type="button"
                        title={plainText(trigger.label)}
                        aria-label={plainText(trigger.label)}
                        className={trigger.attributes?.class ?? undefined}
                    >
                        <Icon icon={trigger.icon} />
                    </PopoverTrigger>
                </div>

                <PopoverContent
                    side="bottom"
                    align="end"
                    sideOffset={8}
                    className={classNames(
                        'fi-dropdown-panel',
                        manager.widthClass,
                    )}
                    style={
                        manager.maxHeight
                            ? {
                                  maxHeight: manager.maxHeight,
                                  overflowY: 'auto',
                              }
                            : undefined
                    }
                >
                    <div className="fi-ta-col-manager">
                        <div className="fi-ta-col-manager-header">
                            <Heading className="fi-ta-col-manager-heading">
                                {manager.heading}
                            </Heading>
                            {!manager.isResetInFooter && (
                                <div>
                                    <button
                                        type="button"
                                        className={manager.resetClass}
                                        onClick={reset}
                                    >
                                        <span className="fi-link-label">
                                            {manager.resetLabel}
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>

                        <div
                            className={manager.grid.class ?? undefined}
                            style={parseStyle(manager.grid.style)}
                        >
                            {state
                                .filter((item) => !item.isHidden)
                                .map((item) => (
                                    <div key={`${item.type}::${item.name}`}>
                                        {item.type === 'group' ? (
                                            <div className="fi-ta-col-manager-group">
                                                <div className="fi-ta-col-manager-item">
                                                    {label(item, null)}
                                                </div>
                                                <div className="fi-ta-col-manager-group-items">
                                                    {(item.columns ?? [])
                                                        .filter(
                                                            (column) =>
                                                                !column.isHidden,
                                                        )
                                                        .map((column) => (
                                                            <div
                                                                key={
                                                                    column.name
                                                                }
                                                            >
                                                                <div className="fi-ta-col-manager-item">
                                                                    {label(
                                                                        column,
                                                                        item.name,
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="fi-ta-col-manager-item">
                                                {label(item, null)}
                                            </div>
                                        )}
                                    </div>
                                ))}
                        </div>

                        {(manager.applyAction || manager.isResetInFooter) && (
                            <div className="fi-ta-col-manager-actions-ctn">
                                {manager.applyAction && (
                                    <Action
                                        node={manager.applyAction}
                                        onClick={() => {
                                            setIsOpen(false)
                                            apply(state)
                                        }}
                                    />
                                )}
                                {manager.isResetInFooter && (
                                    <button
                                        type="button"
                                        className={manager.resetButtonClass}
                                        onClick={reset}
                                    >
                                        <span>{manager.resetLabel}</span>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    )
}
