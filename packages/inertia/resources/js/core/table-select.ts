import type { QueryValue } from './table.ts'
import type { TableController } from './table-client.ts'

/** The selected keys of a table select's state: a list for `multiple()`, or one key. */
export function tableSelectKeys(state: unknown): string[] {
    if (Array.isArray(state)) {
        return state.filter((key) => key !== null && key !== '').map(String)
    }

    return state === null || state === undefined || state === ''
        ? []
        : [String(state)]
}

/**
 * A table select's table, shared by the adapters: its search, sort, filters, page and records per page are kept here,
 * in the browser, and sent with each request for the table through the page's `component` endpoint
 * (`getTableForJs($tableState)`), so nothing goes in the URL; the latest request wins. `controller()` is what the
 * table component takes instead of visiting URLs, with the field's state as its selection.
 */
export function createTableSelect<T>({
    callMethod,
    onTable,
}: {
    callMethod: (
        method: string,
        args: Record<string, unknown>,
        signal: AbortSignal,
    ) => Promise<{ result?: T | null }>
    onTable: (table: T) => void
}) {
    let tableState: Record<string, QueryValue | undefined> = {}
    let request: AbortController | null = null

    const load = (onFinish?: () => void) => {
        request?.abort()
        const controller = new AbortController()
        request = controller

        callMethod(
            'getTableForJs',
            {
                tableState: Object.fromEntries(
                    Object.entries(tableState).filter(
                        ([, value]) => value !== null && value !== undefined,
                    ),
                ),
            },
            controller.signal,
        )
            .then((response) => {
                if (response.result) {
                    onTable(response.result)
                }
            })
            .catch(() => {})
            .finally(() => onFinish?.())
    }

    return {
        /** Whether the table's state was changed here (a page response then keeps the table shown). */
        hasOwnState: () => Object.keys(tableState).length > 0,
        controller: ({
            state,
            setState,
            isMultiple,
            maxItems,
            isDisabled,
        }: {
            state: unknown
            setState: (state: unknown) => void
            isMultiple: boolean
            maxItems: number | null
            isDisabled: boolean
        }): TableController => ({
            visit: (changes) => {
                tableState = { ...tableState, ...changes }
                load()
            },
            reload: (onFinish) => load(onFinish),
            selected: tableSelectKeys(state),
            setSelected: (keys) =>
                setState(isMultiple ? keys : (keys[0] ?? null)),
            maxSelectable: isMultiple ? maxItems : 1,
            isSelectionDisabled: isDisabled,
        }),
    }
}

/** The labels a modal table select shows: its records' labels, or the one label of a single select. */
export function modalTableSelectLabels(props: Record<string, any>): unknown[] {
    if (props.isMultiple) {
        return props.optionLabels ?? []
    }

    const label = props.optionLabel

    return label === null || label === undefined || label === '' ? [] : [label]
}
