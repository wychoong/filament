import type { router as inertiaRouter } from '@inertiajs/core'
import { tableUrl, type QueryValue } from './table.ts'

/** The props a table visit asks for, as an Inertia partial reload. */
export const TABLE_PROPS = ['table', 'filament', 'errors']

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
 * How a table changes its state, shared by the adapters: the page's own table visits its URL with the new query
 * string as a partial reload of `table`; an embedded table (a relation manager's or widget's) reloads the page's
 * content with it; a table with a controller hands the changes to it. Every change but the page resets the page.
 */
export function createTableNavigation({
    router,
    getPageParameter,
    isEmbedded,
    getController,
    reloadPage,
}: {
    router: typeof inertiaRouter
    getPageParameter: () => string
    isEmbedded: boolean
    getController: () => TableController | null | undefined
    reloadPage: (url: string, onFinish?: () => void) => void
}) {
    return {
        visit: (
            changes: Record<string, QueryValue | undefined>,
            shouldResetPage = true,
        ) => {
            const allChanges = {
                ...changes,
                ...(shouldResetPage ? { [getPageParameter()]: null } : {}),
            }
            const controller = getController()

            if (controller) {
                controller.visit(allChanges)

                return
            }

            const url = tableUrl(window.location.href, allChanges)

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
        },
        reload: (onFinish: () => void) => {
            const controller = getController()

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
}

/**
 * The selection a change asks for, limited as the table allows: a single choice keeps the record chosen last, and a
 * limited one refuses records past the limit.
 */
export function limitSelection(
    keys: string[],
    selected: string[],
    maxSelectable: number | null,
): string[] {
    if (maxSelectable === 1) {
        return keys.filter((key) => !selected.includes(key)).slice(-1)
    }

    if (maxSelectable !== null) {
        return keys.slice(0, Math.max(maxSelectable, selected.length))
    }

    return keys
}

export function toggleKey(selected: string[], key: string): string[] {
    return selected.includes(key)
        ? selected.filter((selectedKey) => selectedKey !== key)
        : [...selected, key]
}

/** Selects every selectable record of the page, or deselects them when they all are. */
export function togglePageKeys(
    selected: string[],
    selectableKeys: string[],
): string[] {
    const isPageSelected =
        selectableKeys.length > 0 &&
        selectableKeys.every((key) => selected.includes(key))

    return isPageSelected
        ? selected.filter((key) => !selectableKeys.includes(key))
        : [...new Set([...selected, ...selectableKeys])]
}

export function isEveryKeySelected(
    selected: string[],
    keys: string[],
): boolean {
    return keys.length > 0 && keys.every((key) => selected.includes(key))
}

/** The `aria-sort` of a column header. */
export function ariaSort(column: {
    isSortable: boolean
    sortDirection: 'asc' | 'desc' | null
}): 'ascending' | 'descending' | 'none' | undefined {
    if (!column.isSortable) {
        return undefined
    }

    return column.sortDirection === 'asc'
        ? 'ascending'
        : column.sortDirection === 'desc'
          ? 'descending'
          : 'none'
}

/**
 * A table search field's timing, shared by the adapters: debounced as the table's `searchDebounce()`, or on blur,
 * and on Enter; a value already searched for is not searched again.
 */
export function createSearchDebouncer({
    getDebounce,
    isOnBlur,
    onSearch,
    initialValue,
}: {
    getDebounce: () => number
    isOnBlur: () => boolean
    onSearch: (value: string) => void
    initialValue: string
}) {
    let timeout: ReturnType<typeof setTimeout> | null = null
    let lastSearched = initialValue

    const searchFor = (value: string) => {
        if (value === lastSearched) {
            return
        }

        lastSearched = value
        onSearch(value)
    }

    return {
        /** A visit that changed the search elsewhere (such as the browser's back button). */
        reset: (value: string) => {
            lastSearched = value
        },
        onInput: (value: string) => {
            if (isOnBlur()) {
                return
            }

            if (timeout) {
                clearTimeout(timeout)
            }

            timeout = setTimeout(() => searchFor(value), getDebounce())
        },
        onBlur: (value: string) => {
            if (isOnBlur()) {
                searchFor(value)
            }
        },
        onEnter: (value: string) => searchFor(value),
        dispose: () => {
            if (timeout) {
                clearTimeout(timeout)
            }
        },
    }
}
