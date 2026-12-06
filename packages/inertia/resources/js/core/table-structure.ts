import type { ComponentNode, HtmlAttributes, Text } from './types.ts'

/** A group's header (`generateTableGroupHeaderHtml()`), sent on the record that starts the group. */
export type GroupHeaderNode = {
    key: string | null
    title: string | null
    label: string | null
    description: string | null
    isCollapsible: boolean
    headingTag: string
    checkbox?: GroupCheckboxNode | null
}

export type GroupCheckboxNode = {
    label: string
    recordKeys: string[]
    isDisabled: boolean
}

/** The table's grouping settings and state (`table.grouping`). */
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

/**
 * The state of a group's checkbox (`generateGroupCheckboxHtml()`): checked when every selectable record of the group
 * is selected (on any page), indeterminate when some are; `toggle()` is the selection a click asks for.
 */
export function groupCheckboxState(
    checkbox: GroupCheckboxNode,
    selected: string[],
): {
    isChecked: boolean
    isIndeterminate: boolean
    isDisabled: boolean
    toggle: () => string[]
} {
    const selectedCount = checkbox.recordKeys.filter((key) =>
        selected.includes(key),
    ).length
    const isChecked =
        checkbox.recordKeys.length > 0 &&
        selectedCount === checkbox.recordKeys.length

    return {
        isChecked,
        isIndeterminate: selectedCount > 0 && !isChecked,
        isDisabled: checkbox.isDisabled || checkbox.recordKeys.length === 0,
        toggle: () =>
            isChecked
                ? selected.filter((key) => !checkbox.recordKeys.includes(key))
                : [...new Set([...selected, ...checkbox.recordKeys])],
    }
}

/** The `group` query string value for a grouping and direction (`status:desc`, or `none` for no grouping). */
export function groupingValue(group: string, direction: string): string {
    return group ? `${group}:${direction}` : 'none'
}

/** Whether a group header row has anything to show (otherwise it is hidden from assistive technology). */
export function hasGroupHeaderContent(header: GroupHeaderNode): boolean {
    return (
        [header.title, header.label, header.description].some(
            (value) => value !== null && value !== '',
        ) || header.isCollapsible
    )
}

/** The accessible name of a collapsible group's button. */
export function groupHeaderButtonLabel(
    header: GroupHeaderNode,
): string | undefined {
    return header.label
        ? `${header.label}: ${header.title}`
        : (header.title ?? undefined)
}

/**
 * Which groups are collapsed, as the `filamentTable` Alpine component keeps them: by group title, all collapsed at
 * first when `collapsedGroupsByDefault()`, reset when the grouping changes (the caller resets with `initial()` when
 * `grouping.group` changes). The sets are never mutated, so each adapter can keep them in its own state.
 */
export const collapsedGroups = {
    initial: (
        grouping: GroupingNode | null | undefined,
        titles: Array<string | null>,
    ): Set<string> =>
        new Set(
            grouping?.areCollapsedByDefault
                ? (titles.filter((title) => title !== null) as string[])
                : [],
        ),
    isCollapsed: (collapsed: Set<string>, title: string | null): boolean =>
        title !== null && collapsed.has(title),
    toggle: (collapsed: Set<string>, title: string | null): Set<string> => {
        if (title === null) {
            return collapsed
        }

        const next = new Set(collapsed)

        if (next.has(title)) {
            next.delete(title)
        } else {
            next.add(title)
        }

        return next
    },
}

/** A column or a column group in the column manager (`tableColumns` of the host). */
export type ColumnStateItem = {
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
 * The checkbox of a column, or of a group (checking or unchecking its toggleable columns, indeterminate when only
 * some are shown), in the column manager (`generateColumnManagerHtml()`); `toggle()` is the state a click asks for.
 */
export function columnManagerCheckbox(
    state: ColumnStateItem[],
    item: ColumnStateItem,
    group: string | null,
): {
    isChecked: boolean
    isIndeterminate: boolean
    isDisabled: boolean
    toggle: () => ColumnStateItem[]
} {
    const isGroup = item.type === 'group'
    const groupColumns = (item.columns ?? []).filter(
        (column) => !column.isHidden,
    )
    const isChecked = isGroup
        ? groupColumns.every((column) => column.isToggled)
        : item.isToggled

    return {
        isChecked,
        isIndeterminate:
            isGroup &&
            !isChecked &&
            groupColumns.some((column) => column.isToggled),
        isDisabled: isGroup
            ? groupColumns.every((column) => !column.isToggleable)
            : !item.isToggleable,
        toggle: () =>
            isGroup
                ? updateItem(state, item.name, null, (groupItem) => ({
                      ...groupItem,
                      columns: (groupItem.columns ?? []).map((column) =>
                          column.isToggleable
                              ? { ...column, isToggled: !isChecked }
                              : column,
                      ),
                  }))
                : updateItem(state, item.name, group, (column) => ({
                      ...column,
                      isToggled: !column.isToggled,
                  })),
    }
}

/** The items of the column manager that are shown (a column hidden from the table is not listed). */
export function visibleColumnStateItems(
    items: ColumnStateItem[] | undefined,
): ColumnStateItem[] {
    return (items ?? []).filter((item) => !item.isHidden)
}
