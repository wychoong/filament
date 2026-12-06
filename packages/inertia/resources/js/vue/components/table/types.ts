import type { CopyableData } from '../../../core/copyable.ts'
import type { ComponentNode, HtmlAttributes, SchemaNode, Text } from '../../../core/types.ts'

/** A column's configuration, sent once per table (`Column::toFrontendArray()`). */
export type ColumnNode = {
    type: string
    kind: 'column'
    name: string
    label: Text
    attributes: HtmlAttributes
    headerTooltip: Text
    isSortable: boolean
    props: Record<string, any>
    sortDirection: 'asc' | 'desc' | null
    nextSort: string | null
    [key: string]: any
}

/** The data of one cell (`Column::toFrontendCellArray()`) and where a click on it goes. */
export type CellNode = {
    name: string
    class: string | null
    style: string | null
    props: Record<string, any>
    url: string | null
    hasColumnUrl: boolean
    shouldOpenUrlInNewTab: boolean
    action: { name: string; arguments: Record<string, unknown>; context: Record<string, unknown> } | null
}

export type RecordNode = {
    key: string
    class: string
    isSelectable: boolean
    checkboxLabel: string
    cells: CellNode[]
    actions: ComponentNode[]
    [key: string]: any
}

export type PaginationNode = {
    pageName: string
    currentPage: number
    lastPage: number
    hasPages: boolean
    onFirstPage: boolean
    hasMorePages: boolean
    buttonClass: string
    pages: Array<{ label: string; page: number | null; isActive?: boolean; ariaLabel?: string }>
    overview: string
    label: string
    previousLabel: string
    nextLabel: string
    perPage: number | string
    perPageLabel: string
    perPageOptions: Array<{ value: string; label: string }>
}

export type FiltersNode = {
    statePath: string
    state: Record<string, unknown> | null
    isDeferred: boolean
    schema: SchemaNode
    heading: string
    activeCount: number
    triggerAction: ComponentNode & {
        attributes: HtmlAttributes
        icon: string | null
        label: Text
        badge: Text
        badgeClass: string | null
    }
    applyAction: ComponentNode | null
    resetAction: ComponentNode | null
    widthClass: string
}

export type TableNode = {
    type: 'table'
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
    records: RecordNode[]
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
    filters: FiltersNode | null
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
    emptyState: { heading: Text; description: Text; icon: string | null; actions: ComponentNode[] }
    iconKeys: Record<'sort' | 'sortAsc' | 'sortDesc' | 'previous' | 'next', string | null>
    [key: string]: any
}

export type TextItem = {
    attributes?: HtmlAttributes
    content: HtmlAttributes | null
    text: Text
    parts: Array<{ text: Text; url: string | null; shouldOpenUrlInNewTab: boolean }> | null
    url: string | null
    shouldOpenUrlInNewTab: boolean
    icon: string | null
    iconSize: string
    iconAttributes: HtmlAttributes | null
    iconPosition: 'before' | 'after'
    tooltip: Text
    copyable: CopyableData | null
    isOverListLimit?: boolean
}
