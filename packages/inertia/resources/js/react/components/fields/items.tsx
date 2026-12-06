import { Popover, PopoverContent } from '@ui-sdk/react/popover'
import { useEffect, useState, type ReactNode } from 'react'
import {
    blockPickerAlign,
    blockPickerGroups,
    type BlockPickerNode,
    itemActionMount,
    itemReorderLabels,
    type ItemNode,
    type ItemsLayout,
    itemsPrefix,
    orderItems,
    readItemCollapsed,
    storeItemCollapsed,
    syncCollapsedItems,
} from '../../../core/items.ts'
import type { ComponentNode, Text } from '../../../core/types.ts'
import { useModalLevel, usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    textProps,
} from '../../utilities.tsx'
import { Action, type ActionNode } from '../actions/action.tsx'
import {
    SortableItem,
    SortableList,
    withoutTabStop,
    type SortableItemState,
} from '../../sortable.tsx'
import { Icon } from '../icon.tsx'
import { BareSchemaComponent, Schema } from '../schema.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'

/**
 * Runs one of the field's own actions (add, delete, clone, move, reorder) through the page's action endpoint, so the
 * server changes the items as it does under Livewire; `extraArguments` are added to the action's own (the block to
 * add, the new order).
 */
function useRunItemAction() {
    const { mountAction } = usePage()
    const nestingIndex = useModalLevel()

    return (
        action: ActionNode,
        extraArguments: Record<string, unknown> = {},
    ) => {
        const mount = itemActionMount(action, extraArguments)

        if (mount) {
            mountAction(mount, action.opensModal, nestingIndex)
        }
    }
}

function ItemAction({ action }: { action: ActionNode | null | undefined }) {
    if (!action) {
        return null
    }

    return <Action node={action as unknown as ComponentNode} />
}

/**
 * A block picker, with the markup of `Builder::generateBlockPickerHtml()`: the add action as the trigger of a dropdown
 * (UI SDK popover) listing the blocks (in groups, searchable); choosing one runs the add action with its name.
 */
function BlockPicker({
    trigger,
    picker,
    alignment,
    afterItem,
}: {
    trigger: ActionNode
    picker: BlockPickerNode
    alignment?: string | null
    afterItem?: string
}) {
    const runItemAction = useRunItemAction()
    const [isOpen, setIsOpen] = useState(false)
    const [triggerElement, setTriggerElement] = useState<HTMLDivElement | null>(
        null,
    )
    const [search, setSearch] = useState('')
    const needle = search.trim()
    const { visibleBlocks, groups, hasGroups } = blockPickerGroups(
        picker.blocks,
        search,
    )

    const choose = (name: string) => {
        setIsOpen(false)
        runItemAction(trigger, {
            block: name,
            ...(afterItem ? { afterItem } : {}),
        })
    }

    return (
        <div
            className={classNames(
                'fi-dropdown',
                'fi-fo-builder-block-picker',
                alignment ? `fi-align-${alignment}` : null,
            )}
        >
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div ref={setTriggerElement} className="fi-dropdown-trigger">
                    <Action
                        node={trigger as unknown as ComponentNode}
                        onClick={() => setIsOpen(!isOpen)}
                    />
                </div>

                {picker.blocks.length > 0 && (
                    <PopoverContent
                        side="bottom"
                        align={blockPickerAlign(alignment)}
                        sideOffset={8}
                        anchor={triggerElement}
                        className={classNames(
                            'fi-dropdown-panel',
                            picker.widthClass,
                        )}
                    >
                        <div className="fi-dropdown-list">
                            {picker.isSearchable && (
                                <div className="fi-fo-builder-block-picker-search-ctn">
                                    <input
                                        aria-label={
                                            picker.searchPrompt ?? undefined
                                        }
                                        placeholder={
                                            picker.searchPrompt ?? undefined
                                        }
                                        type="text"
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        onKeyDown={(event) =>
                                            event.key === 'Enter' &&
                                            event.preventDefault()
                                        }
                                        className="fi-input"
                                    />
                                </div>
                            )}

                            <div
                                className={
                                    hasGroups
                                        ? classNames(
                                              picker.gridAttributes.class,
                                              'fi-fo-builder-block-picker-groups',
                                          )
                                        : undefined
                                }
                                style={
                                    hasGroups
                                        ? parseStyle(
                                              picker.gridAttributes.style,
                                          )
                                        : undefined
                                }
                            >
                                {groups.map(([group, blocks]) => (
                                    <div
                                        key={group}
                                        role={group ? 'group' : undefined}
                                        aria-label={group || undefined}
                                        className={
                                            hasGroups
                                                ? 'fi-fo-builder-block-picker-group'
                                                : (picker.gridAttributes
                                                      .class ?? undefined)
                                        }
                                        style={
                                            hasGroups
                                                ? undefined
                                                : parseStyle(
                                                      picker.gridAttributes
                                                          .style,
                                                  )
                                        }
                                    >
                                        {group && (
                                            <div className="fi-fo-builder-block-picker-group-label">
                                                {group}
                                            </div>
                                        )}
                                        {blocks.map((block) => (
                                            <button
                                                key={block.name}
                                                type="button"
                                                className="fi-dropdown-list-item fi-color fi-color-gray"
                                                onClick={() =>
                                                    choose(block.name)
                                                }
                                            >
                                                <Icon
                                                    icon={block.icon}
                                                    className="fi-color fi-color-gray fi-text-color-500"
                                                />
                                                <span
                                                    className="fi-dropdown-list-item-label"
                                                    {...textProps(block.label)}
                                                />
                                            </button>
                                        ))}
                                    </div>
                                ))}
                            </div>

                            {picker.isSearchable &&
                                needle &&
                                visibleBlocks.length === 0 && (
                                    <div
                                        role="status"
                                        aria-live="polite"
                                        className="fi-fo-builder-block-picker-no-search-results-message"
                                        {...textProps(
                                            picker.noSearchResultsMessage,
                                        )}
                                    />
                                )}
                        </div>
                    </PopoverContent>
                )}
            </Popover>
        </div>
    )
}

/**
 * The repeater (`repeater.index`, `.simple` and `.table`) and the builder, with the markup of their
 * `toEmbeddedHtml()`: items with their headers (reorder handle, move up / down, label and number, block icon, extra,
 * edit, clone and delete actions, collapse toggle), add-between actions or labels between items, collapse and expand
 * all, and the add action (a block picker for the builder). Each item is its child schema, keyed by the item's key,
 * so its fields have the item's state paths and get their own validation errors.
 */
export function Items({ node }: FilamentComponentProps) {
    const props = node.props
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const items: ItemNode[] = props.items ?? []
    const layout: ItemsLayout = props.layout
    const prefix = itemsPrefix(layout)
    const runItemAction = useRunItemAction()
    const itemKeys = items.map((item) => item.key).join('\u0000')
    // A dropped item's new place is shown at once; the field's `reorder` action then answers with the saved order.
    const [pendingOrder, setPendingOrder] = useState<string[] | null>(null)

    useEffect(() => setPendingOrder(null), [itemKeys])

    const orderedItems = orderItems(items, pendingOrder)
    const reorderAction = props.reorderAction as ActionNode | null
    const labelsByKey = itemReorderLabels(items, props.reordering?.item)
    // Dragging an item by its handle, or picking it up from the handle with the keyboard, runs the field's `reorder`
    // action with the new order, as Blade's `x-sortable` does.
    const sortableList = (children: ReactNode) => (
        <SortableList
            ids={orderedItems.map((item) => item.key)}
            isEnabled={Boolean(reorderAction) && items.length > 1}
            getLabel={(key) => labelsByKey.get(key) ?? key}
            messages={props.reordering}
            onReorder={(keys) => {
                setPendingOrder(keys)

                if (reorderAction) {
                    runItemAction(reorderAction, { items: keys })
                }
            }}
        >
            {children}
        </SortableList>
    )
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() =>
        Object.fromEntries(
            items.map((item) => [item.key, readItemCollapsed(item)]),
        ),
    )

    // New items start expanded (or as the server says); removed ones are forgotten.
    useEffect(() => {
        setCollapsed((current) => syncCollapsedItems(items, current))
    }, [itemKeys])

    const setItemCollapsed = (item: ItemNode, isCollapsed: boolean) => {
        setCollapsed((current) => ({ ...current, [item.key]: isCollapsed }))

        storeItemCollapsed(item, isCollapsed)
    }

    const setAllCollapsed = (isCollapsed: boolean) => {
        for (const item of items) {
            setItemCollapsed(item, isCollapsed)
        }
    }

    const schemas = node.schemas ?? {}
    type ItemActionEntry = {
        key: string
        content: ReactNode
        className?: string
    }

    const startActions = (
        item: ItemNode,
        sortable: SortableItemState,
    ): ItemActionEntry[] =>
        [
            reorderAction
                ? {
                      key: 'reorder',
                      content: (
                          <Action
                              node={props.reorderAction}
                              onClick={() => {}}
                              elementProps={{
                                  ref: sortable.handleRef,
                                  ...withoutTabStop(sortable.handleAttributes),
                              }}
                          />
                      ),
                  }
                : null,
            item.moveUpAction
                ? {
                      key: 'up',
                      content: <ItemAction action={item.moveUpAction} />,
                      className: props.isReorderableWithButtons
                          ? ''
                          : 'fi-sr-only',
                  }
                : null,
            item.moveDownAction
                ? {
                      key: 'down',
                      content: <ItemAction action={item.moveDownAction} />,
                      className: props.isReorderableWithButtons
                          ? ''
                          : 'fi-sr-only',
                  }
                : null,
        ].filter((entry): entry is ItemActionEntry => entry !== null)

    const endActions = (item: ItemNode): ItemActionEntry[] =>
        [
            ...item.extraActions.map((action) => ({
                key: `extra-${action.name}`,
                content: <ItemAction action={action} />,
            })),
            item.editAction
                ? {
                      key: 'edit',
                      content: <ItemAction action={item.editAction} />,
                  }
                : null,
            item.cloneAction
                ? {
                      key: 'clone',
                      content: <ItemAction action={item.cloneAction} />,
                  }
                : null,
            item.deleteAction
                ? {
                      key: 'delete',
                      content: <ItemAction action={item.deleteAction} />,
                  }
                : null,
        ].filter((entry): entry is ItemActionEntry => entry !== null)

    const renderEntries = (entries: ItemActionEntry[], Tag: 'li' | 'div') =>
        entries.map((entry) => (
            <Tag
                key={entry.key}
                className={entry.className || undefined}
                onClick={(event) => event.stopPropagation()}
            >
                {entry.content}
            </Tag>
        ))

    const addAction = props.addAction as ActionNode | null

    const addButton = addAction ? (
        layout === 'builder' ? (
            <BlockPicker
                trigger={addAction}
                picker={props.blockPicker}
                alignment={props.addActionAlignment}
            />
        ) : (
            <div
                className={classNames(
                    `${prefix}-add`,
                    props.addActionAlignment
                        ? `fi-align-${props.addActionAlignment}`
                        : null,
                )}
            >
                <ItemAction action={addAction} />
            </div>
        )
    ) : null

    const outer = (children: ReactNode) => (
        <FieldWrapper node={node} labelTag="div">
            <div
                id={props.id}
                role="group"
                aria-labelledby={`${props.id}-label`}
                aria-describedby={accessibilityAttributes['aria-describedby']}
                className={classNames(prefix, {
                    'fi-collapsible': props.isCollapsible,
                    'fi-compact': layout === 'table' && props.isCompact,
                })}
            >
                {children}
                {addButton}
            </div>
        </FieldWrapper>
    )

    if (layout === 'table') {
        const columns = props.tableColumns ?? []
        const hasReorderColumn =
            items.length > 1 &&
            (props.isReorderableWithButtons || Boolean(props.reorderAction))
        const hasActionsColumn = items.some(
            (item) =>
                item.cloneAction ||
                item.deleteAction ||
                item.extraActions.length,
        )

        return outer(
            items.length > 0 && (
                <table>
                    <thead>
                        <tr>
                            {hasReorderColumn && (
                                <th
                                    scope="col"
                                    className="fi-fo-table-repeater-empty-header-cell"
                                >
                                    <span className="fi-sr-only">
                                        {props.labels?.reorderColumn}
                                    </span>
                                </th>
                            )}
                            {columns.map(
                                (
                                    column: {
                                        label: Text
                                        isHeaderLabelHidden: boolean
                                        isMarkedAsRequired: boolean
                                        canHeaderWrap: boolean
                                        alignment: string | null
                                        width: string | null
                                    },
                                    index: number,
                                ) => (
                                    <th
                                        key={index}
                                        scope="col"
                                        className={classNames(
                                            {
                                                'fi-wrapped':
                                                    column.canHeaderWrap,
                                            },
                                            column.alignment
                                                ? `fi-align-${column.alignment}`
                                                : null,
                                        )}
                                        style={
                                            column.width
                                                ? { width: column.width }
                                                : undefined
                                        }
                                    >
                                        {column.isHeaderLabelHidden ? (
                                            <span
                                                className="fi-sr-only"
                                                {...textProps(column.label)}
                                            />
                                        ) : (
                                            <>
                                                <span
                                                    {...textProps(column.label)}
                                                />
                                                {column.isMarkedAsRequired && (
                                                    <>
                                                        <sup
                                                            aria-hidden="true"
                                                            className="fi-fo-table-repeater-header-required-mark"
                                                        >
                                                            *
                                                        </sup>
                                                        <span className="fi-sr-only">
                                                            {' '}
                                                            {
                                                                props.labels
                                                                    ?.requiredMark
                                                            }
                                                        </span>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </th>
                                ),
                            )}
                            {hasActionsColumn && (
                                <th
                                    scope="col"
                                    className="fi-fo-table-repeater-empty-header-cell"
                                >
                                    <span className="fi-sr-only">
                                        {props.labels?.actionsColumn}
                                    </span>
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {sortableList(
                            orderedItems.map((item) => {
                                const components =
                                    schemas[item.key]?.components ?? []

                                return (
                                    <SortableItem key={item.key} id={item.key}>
                                        {(sortable) => (
                                            <tr
                                                ref={sortable.itemRef}
                                                className={
                                                    sortable.isDragging
                                                        ? 'fi-sortable-ghost'
                                                        : undefined
                                                }
                                            >
                                                {hasReorderColumn && (
                                                    <td>
                                                        {startActions(
                                                            item,
                                                            sortable,
                                                        ).length > 0 && (
                                                            <div className="fi-fo-table-repeater-actions">
                                                                {renderEntries(
                                                                    startActions(
                                                                        item,
                                                                        sortable,
                                                                    ),
                                                                    'div',
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                )}
                                                {(item.cells ?? []).map(
                                                    (cell, index) => {
                                                        const component =
                                                            components.find(
                                                                (candidate) =>
                                                                    candidate.key ===
                                                                    cell.key,
                                                            )

                                                        if (cell.isHidden) {
                                                            return component ? (
                                                                <BareSchemaComponent
                                                                    key={index}
                                                                    node={
                                                                        component
                                                                    }
                                                                />
                                                            ) : null
                                                        }

                                                        return component ? (
                                                            <td
                                                                key={index}
                                                                className={
                                                                    cell.verticalAlignment
                                                                        ? `fi-vertical-align-${cell.verticalAlignment}`
                                                                        : undefined
                                                                }
                                                            >
                                                                <BareSchemaComponent
                                                                    node={
                                                                        component
                                                                    }
                                                                />
                                                            </td>
                                                        ) : (
                                                            <td
                                                                key={index}
                                                                className="fi-hidden"
                                                            />
                                                        )
                                                    },
                                                )}
                                                {hasActionsColumn && (
                                                    <td>
                                                        {endActions(item)
                                                            .length > 0 && (
                                                            <div className="fi-fo-table-repeater-actions">
                                                                {renderEntries(
                                                                    endActions(
                                                                        item,
                                                                    ),
                                                                    'div',
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                )}
                                            </tr>
                                        )}
                                    </SortableItem>
                                )
                            }),
                        )}
                    </tbody>
                </table>
            ),
        )
    }

    if (layout === 'simple') {
        return outer(
            items.length > 0 && (
                <ul
                    className={classNames(
                        props.gridAttributes?.class,
                        'fi-fo-simple-repeater-items',
                    )}
                    style={parseStyle(props.gridAttributes?.style)}
                >
                    {sortableList(
                        orderedItems.map((item) => (
                            <SortableItem key={item.key} id={item.key}>
                                {(sortable) => {
                                    const actions = [
                                        ...startActions(item, sortable),
                                        ...endActions(item),
                                    ]

                                    return (
                                        <li
                                            ref={sortable.itemRef}
                                            className={classNames(
                                                'fi-fo-simple-repeater-item',
                                                {
                                                    'fi-sortable-ghost':
                                                        sortable.isDragging,
                                                },
                                            )}
                                        >
                                            <div className="fi-fo-simple-repeater-item-content">
                                                <Schema
                                                    schema={schemas[item.key]}
                                                />
                                            </div>
                                            {actions.length > 0 && (
                                                <ul className="fi-fo-simple-repeater-item-actions">
                                                    {renderEntries(
                                                        actions,
                                                        'li',
                                                    )}
                                                </ul>
                                            )}
                                        </li>
                                    )
                                }}
                            </SortableItem>
                        )),
                    )}
                </ul>
            ),
        )
    }

    const HeadingTag = (props.headingTag ?? 'h4') as 'h4'

    return outer(
        <>
            {(props.collapseAllAction || props.expandAllAction) && (
                <div
                    className={classNames(`${prefix}-actions`, {
                        'fi-hidden': items.length < 2,
                    })}
                >
                    {props.collapseAllAction && (
                        <span>
                            <Action
                                node={props.collapseAllAction}
                                onClick={() => setAllCollapsed(true)}
                            />
                        </span>
                    )}
                    {props.expandAllAction && (
                        <span>
                            <Action
                                node={props.expandAllAction}
                                onClick={() => setAllCollapsed(false)}
                            />
                        </span>
                    )}
                </div>
            )}

            {items.length > 0 && (
                <ul
                    className={classNames(
                        layout === 'builder'
                            ? null
                            : props.gridAttributes?.class,
                        `${prefix}-items`,
                    )}
                    style={
                        layout === 'builder'
                            ? undefined
                            : parseStyle(props.gridAttributes?.style)
                    }
                >
                    {sortableList(
                        orderedItems.flatMap((item, index) => {
                            const isCollapsed = Boolean(collapsed[item.key])
                            const end = endActions(item)
                            const hasLabel = isFilled(item.label)
                            const renderItem = (
                                sortable: SortableItemState,
                            ) => {
                                const start = startActions(item, sortable)
                                const hasHeader =
                                    props.hasItemHeaders &&
                                    (start.length > 0 ||
                                        hasLabel ||
                                        Boolean(item.icon) ||
                                        end.length > 0 ||
                                        props.isCollapsible)

                                return (
                                    <li
                                        ref={sortable.itemRef}
                                        className={classNames(
                                            `${prefix}-item`,
                                            {
                                                [`${prefix}-item-has-header`]:
                                                    hasHeader,
                                                'fi-collapsed': isCollapsed,
                                                'fi-sortable-ghost':
                                                    sortable.isDragging,
                                            },
                                        )}
                                    >
                                        {hasHeader && (
                                            <div
                                                className={`${prefix}-item-header`}
                                                onClick={
                                                    props.isCollapsible
                                                        ? () =>
                                                              setItemCollapsed(
                                                                  item,
                                                                  !isCollapsed,
                                                              )
                                                        : undefined
                                                }
                                            >
                                                {start.length > 0 && (
                                                    <ul
                                                        className={`${prefix}-item-header-start-actions`}
                                                    >
                                                        {renderEntries(
                                                            start,
                                                            'li',
                                                        )}
                                                    </ul>
                                                )}

                                                {item.icon && (
                                                    <Icon
                                                        icon={item.icon}
                                                        className={`${prefix}-item-header-icon`}
                                                    />
                                                )}

                                                {hasLabel && (
                                                    <HeadingTag
                                                        className={classNames(
                                                            `${prefix}-item-header-label`,
                                                            {
                                                                'fi-truncated':
                                                                    props.isItemLabelTruncated,
                                                            },
                                                        )}
                                                    >
                                                        <span
                                                            {...textProps(
                                                                item.label,
                                                            )}
                                                        />
                                                        {item.number !== null &&
                                                            ` ${item.number}`}
                                                    </HeadingTag>
                                                )}

                                                {(end.length > 0 ||
                                                    props.isCollapsible) && (
                                                    <ul
                                                        className={`${prefix}-item-header-end-actions`}
                                                    >
                                                        {renderEntries(
                                                            end,
                                                            'li',
                                                        )}
                                                        {props.isCollapsible && (
                                                            <li
                                                                className={`${prefix}-item-header-collapsible-actions`}
                                                                onClick={(
                                                                    event,
                                                                ) => {
                                                                    event.stopPropagation()
                                                                    setItemCollapsed(
                                                                        item,
                                                                        !isCollapsed,
                                                                    )
                                                                }}
                                                            >
                                                                <div
                                                                    className={`${prefix}-item-header-collapse-action`}
                                                                >
                                                                    <Action
                                                                        node={
                                                                            props.collapseAction
                                                                        }
                                                                        onClick={() => {}}
                                                                    />
                                                                </div>
                                                                <div
                                                                    className={`${prefix}-item-header-expand-action`}
                                                                >
                                                                    <Action
                                                                        node={
                                                                            props.expandAction
                                                                        }
                                                                        onClick={() => {}}
                                                                    />
                                                                </div>
                                                            </li>
                                                        )}
                                                    </ul>
                                                )}
                                            </div>
                                        )}

                                        <div
                                            className={classNames(
                                                `${prefix}-item-content`,
                                                {
                                                    [`${prefix}-item-content-has-preview`]:
                                                        Boolean(item.preview),
                                                },
                                            )}
                                            style={
                                                isCollapsed
                                                    ? { display: 'none' }
                                                    : undefined
                                            }
                                        >
                                            {item.preview ? (
                                                <>
                                                    <div
                                                        className={classNames(
                                                            'fi-fo-builder-item-preview',
                                                            {
                                                                'fi-interactive':
                                                                    props.hasInteractiveBlockPreviews,
                                                            },
                                                        )}
                                                        dangerouslySetInnerHTML={{
                                                            __html: item.preview
                                                                .html,
                                                        }}
                                                    />
                                                    {item.editAction &&
                                                        !props.hasInteractiveBlockPreviews && (
                                                            <div
                                                                className="fi-fo-builder-item-preview-edit-overlay"
                                                                role="button"
                                                                onClick={(
                                                                    event,
                                                                ) => {
                                                                    event.stopPropagation()
                                                                    runItemAction(
                                                                        item.editAction!,
                                                                    )
                                                                }}
                                                            />
                                                        )}
                                                </>
                                            ) : (
                                                <Schema
                                                    schema={schemas[item.key]}
                                                />
                                            )}
                                        </div>
                                    </li>
                                )
                            }

                            const entries = [
                                <SortableItem key={item.key} id={item.key}>
                                    {renderItem}
                                </SortableItem>,
                            ]

                            if (index < items.length - 1) {
                                if (item.addBetweenAction) {
                                    entries.push(
                                        <li
                                            key={`${item.key}-add-between`}
                                            className={`${prefix}-add-between-items-ctn`}
                                        >
                                            <div
                                                className={`${prefix}-add-between-items`}
                                            >
                                                {layout === 'builder' ? (
                                                    <div className="fi-fo-builder-block-picker-ctn">
                                                        <BlockPicker
                                                            trigger={
                                                                item.addBetweenAction
                                                            }
                                                            picker={
                                                                props.blockPicker
                                                            }
                                                            afterItem={item.key}
                                                        />
                                                    </div>
                                                ) : (
                                                    <ItemAction
                                                        action={
                                                            item.addBetweenAction
                                                        }
                                                    />
                                                )}
                                            </div>
                                        </li>,
                                    )
                                } else if (isFilled(props.labelBetweenItems)) {
                                    entries.push(
                                        <li
                                            key={`${item.key}-label-between`}
                                            className={`${prefix}-label-between-items-ctn`}
                                        >
                                            <div
                                                className={`${prefix}-label-between-items-divider-before`}
                                            />
                                            <span
                                                className={`${prefix}-label-between-items`}
                                            >
                                                {props.labelBetweenItems}
                                            </span>
                                            <div
                                                className={`${prefix}-label-between-items-divider-after`}
                                            />
                                        </li>,
                                    )
                                }
                            }

                            return entries
                        }),
                    )}
                </ul>
            )}
        </>,
    )
}

export const itemsFieldComponents = {
    'filament-forms::components.builder': Items,
    'filament-forms::components.repeater.index': Items,
    'filament-forms::components.repeater.simple': Items,
    'filament-forms::components.repeater.table': Items,
}
