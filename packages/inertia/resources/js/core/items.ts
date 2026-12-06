// The repeater and builder without a framework: their item and block picker shapes, the class prefix of each layout,
// collapsed items remembered in local storage, the order shown while a drop waits for the server, the labels the
// reordering announcements use, the block picker's search and groups, and the arguments the field's own actions run
// with.
import type { ActionNode } from './actions.ts'
import { isFilled, plainText } from './text.ts'
import type { Text } from './types.ts'

export type ItemNode = {
    key: string
    reorderLabel?: string
    label: Text
    number: number | null
    icon?: string | null
    block?: string
    isCollapsed: boolean
    collapseKey: string | null
    preview?: { html: string } | null
    moveUpAction: ActionNode | null
    moveDownAction: ActionNode | null
    editAction?: ActionNode | null
    cloneAction: ActionNode | null
    deleteAction: ActionNode | null
    extraActions: ActionNode[]
    addBetweenAction: ActionNode | null
    cells?: Array<{
        key: string | null
        isHidden: boolean
        verticalAlignment: string | null
    }> | null
}

export type BlockPickerBlock = {
    name: string
    label: Text
    icon: string | null
    group: string | null
}

export type BlockPickerNode = {
    blocks: BlockPickerBlock[]
    gridAttributes: { class: string | null; style: string | null }
    widthClass: string | null
    isSearchable: boolean
    searchPrompt: string | null
    noSearchResultsMessage: Text
}

export type ItemsLayout = 'index' | 'simple' | 'table' | 'builder'

/** The class prefix of a layout's markup. */
export function itemsPrefix(layout: ItemsLayout): string {
    return layout === 'builder'
        ? 'fi-fo-builder'
        : layout === 'simple'
          ? 'fi-fo-simple-repeater'
          : layout === 'table'
            ? 'fi-fo-table-repeater'
            : 'fi-fo-repeater'
}

/** Whether an item starts collapsed: as remembered under its collapse key, or as the server says. */
export function readItemCollapsed(item: ItemNode): boolean {
    if (!item.collapseKey) {
        return item.isCollapsed
    }

    const stored = window.localStorage.getItem(item.collapseKey)

    return stored === null ? item.isCollapsed : stored === 'true'
}

export function storeItemCollapsed(item: ItemNode, isCollapsed: boolean): void {
    if (item.collapseKey) {
        window.localStorage.setItem(item.collapseKey, String(isCollapsed))
    }
}

/**
 * The collapsed state of the current items: kept for items already known, read for new ones; removed ones are
 * forgotten.
 */
export function syncCollapsedItems(
    items: ItemNode[],
    current: Record<string, boolean>,
): Record<string, boolean> {
    return Object.fromEntries(
        items.map((item) => [
            item.key,
            item.key in current ? current[item.key] : readItemCollapsed(item),
        ]),
    )
}

/** The items in a dropped order, shown at once while the field's `reorder` action saves it. */
export function orderItems(
    items: ItemNode[],
    pendingOrder: string[] | null,
): ItemNode[] {
    return pendingOrder
        ? [...items].sort(
              (a, b) =>
                  pendingOrder.indexOf(a.key) - pendingOrder.indexOf(b.key),
          )
        : items
}

/** The name of each item in the reordering announcements. */
export function itemReorderLabels(
    items: ItemNode[],
    fallback: string | null | undefined,
): Map<string, string> {
    return new Map(
        items.map((item) => [
            item.key,
            item.reorderLabel ?? fallback ?? item.key,
        ]),
    )
}

/**
 * The mount request of one of the field's own actions (add, delete, clone, move, reorder) with `extraArguments` added
 * to its own (the block to add, the new order), or `null` for an action that cannot run.
 */
export function itemActionMount(
    action: ActionNode,
    extraArguments: Record<string, unknown> = {},
): NonNullable<ActionNode['mount']> | null {
    if (!action.mount || action.isDisabled) {
        return null
    }

    return {
        ...action.mount,
        arguments: { ...action.mount.arguments, ...extraArguments },
    }
}

/** The blocks matching a search, in their groups (`''` for blocks without one), and whether the picker has groups. */
export function blockPickerGroups(
    blocks: BlockPickerBlock[],
    search: string,
): {
    visibleBlocks: BlockPickerBlock[]
    groups: Array<[string, BlockPickerBlock[]]>
    hasGroups: boolean
} {
    const needle = search.trim().toLowerCase()
    const visibleBlocks = blocks.filter(
        (block) =>
            !needle || plainText(block.label).toLowerCase().includes(needle),
    )
    const groups = new Map<string, BlockPickerBlock[]>()

    for (const block of visibleBlocks) {
        groups.set(block.group ?? '', [
            ...(groups.get(block.group ?? '') ?? []),
            block,
        ])
    }

    return {
        visibleBlocks,
        groups: [...groups.entries()],
        hasGroups: blocks.some((block) => isFilled(block.group)),
    }
}

/** The popover alignment of a block picker from the add action's alignment. */
export function blockPickerAlign(
    alignment: string | null | undefined,
): 'start' | 'end' | 'center' {
    return alignment === 'start' || alignment === 'left'
        ? 'start'
        : alignment === 'end' || alignment === 'right'
          ? 'end'
          : 'center'
}
