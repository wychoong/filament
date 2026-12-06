import type { GroupHeaderNode } from './table-structure.ts'
import type { ComponentNode, HtmlAttributes } from './types.ts'

/** A column's cell placed in a record's columns layout (`Column::renderInLayout()`). */
export type LayoutColumnNode = {
    kind: 'column'
    name: string
    wrapper: HtmlAttributes | null
    cell: any
}

/** A layout component (`Split`, `Stack`, `Panel`, `Grid`, or a `View` layout) in a record's columns layout. */
export type LayoutComponentNode = {
    kind: 'layout'
    type: string
    wrapper: HtmlAttributes | null
    attributes: HtmlAttributes
    components: LayoutNode[]
}

export type LayoutNode = LayoutColumnNode | LayoutComponentNode

/** A table's columns layout settings (`table.columnsLayout`). */
export type ColumnsLayoutNode = {
    content: HtmlAttributes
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

/** A record of a table with a columns layout: its layout instead of cells. */
export type LayoutRecordNode = {
    key: string
    class: string
    isSelectable: boolean
    checkboxLabel: string
    reorderLabel?: string | null
    layout?: LayoutNode[]
    collapsible?: {
        isCollapsed: boolean
        label: string
        node: LayoutComponentNode
    } | null
    url?: string | null
    shouldOpenUrlInNewTab?: boolean
    action?: {
        name: string
        arguments: Record<string, unknown>
        context: Record<string, unknown>
    } | null
    actions: ComponentNode[]
    groupTitle?: string | null
    groupHeader?: GroupHeaderNode | null
}

/** The `sort` value the content header's column select asks for (the direction kept, `null` for the default). */
export function contentHeaderSort(
    column: string,
    direction: string | null,
): string | null {
    return column ? `${column}:${direction ?? 'asc'}` : null
}

/**
 * Whether a click on a grid group header toggles it: a collapsible group, and not a click on its checkbox.
 */
export function shouldToggleGridGroup(
    header: GroupHeaderNode,
    target: EventTarget | null,
): boolean {
    return (
        header.isCollapsible &&
        !(target as HTMLElement | null)?.closest?.('.fi-ta-group-checkbox')
    )
}
