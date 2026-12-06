import { requestPageData, updateColumnStateRequest } from './http.ts'
import type { HtmlAttributes, Text } from './types.ts'

/** What every editable column's cell receives (`CanUpdateState::getEditableFrontendCellProps()`). */
export type EditableCellProps = {
    name: string
    recordKey: string
    state: unknown
    isDisabled: boolean
    ariaLabel: string
    tooltip: Text
    messages: { saving: string; saved: string; failure: string }
    attributes: HtmlAttributes
    inputAttributes?: HtmlAttributes
}

export type EditableCellState = {
    state: unknown
    error: string | undefined
    status: string | undefined
    isLoading: boolean
}

export function normalizeEditableValue(value: unknown): string {
    if (value === null || value === undefined) {
        return ''
    }

    return typeof value === 'boolean' ? (value ? '1' : '0') : String(value)
}

/**
 * The state of an editable cell, as Filament's `editableTableColumn` Alpine component keeps it, shared by the
 * adapters: the value shown, the error of the last save (shown as the input's tooltip and announced), a status for
 * assistive technology, and whether a save is in flight (the input is disabled meanwhile). A new value is posted to the
 * page's `column` endpoint; after a successful save the table is reloaded, so the cell shows the state the server kept
 * (mutators and `updateStateUsing()` included). A failed save keeps the value that was entered. The adapter calls
 * `serverStateChanged()` when the cell's props bring a new state.
 */
export function createEditableCell(
    getProps: () => EditableCellProps,
    getTable: () => {
        host: Record<string, string>
        reload: (onFinish: () => void) => void
    },
) {
    let current: EditableCellState = {
        state: getProps().state,
        error: undefined,
        status: undefined,
        isLoading: false,
    }
    const listeners = new Set<() => void>()

    const set = (changes: Partial<EditableCellState>) => {
        current = { ...current, ...changes }
        listeners.forEach((listener) => listener())
    }

    return {
        getState: () => current,
        subscribe: (listener: () => void) => {
            listeners.add(listener)

            return () => {
                listeners.delete(listener)
            }
        },
        /** A reload that brings a different server state (after a save, or any table visit) shows it. */
        serverStateChanged: () => {
            if (!current.isLoading) {
                set({ state: getProps().state })
            }
        },
        setState: (state: unknown) => set({ state }),
        clearError: () => {
            if (!current.isLoading) {
                set({ error: undefined, status: undefined })
            }
        },
        save: async (value: unknown) => {
            const props = getProps()

            set({ state: value })

            if (current.isLoading || props.isDisabled) {
                return
            }

            if (
                normalizeEditableValue(value) ===
                normalizeEditableValue(props.state)
            ) {
                set({ error: undefined })

                return
            }

            set({
                error: undefined,
                isLoading: true,
                status: props.messages.saving,
            })

            const table = getTable()

            try {
                const response = await updateColumnStateRequest({
                    _column: props.name,
                    _record: props.recordKey,
                    _value: value,
                    _table: table.host,
                })

                if (response.error) {
                    set({
                        error: response.error,
                        status: response.error,
                        isLoading: false,
                    })

                    return
                }

                set({ status: props.messages.saved })
                table.reload(() => set({ isLoading: false }))
            } catch {
                set({
                    error: props.messages.failure,
                    status: props.messages.failure,
                    isLoading: false,
                })
            }
        },
    }
}

/** The input's accessibility attributes: its label, and whether it is invalid (described by the error) or busy. */
export function editableCellAccessibility(
    props: EditableCellProps,
    state: EditableCellState,
    errorId: string,
): Record<string, string | undefined> {
    return {
        'aria-label': props.ariaLabel,
        'aria-invalid': state.error ? 'true' : undefined,
        'aria-busy': state.isLoading ? 'true' : undefined,
        'aria-describedby': state.error !== undefined ? errorId : undefined,
    }
}

/** The methods of a select column that the browser calls through the page's `column-method` endpoint. */
export const SELECT_COLUMN_METHODS = {
    searchResults: 'getOptionsSearchResultsForJs',
    optionLabel: 'getOptionLabel',
    optionLabels: 'getOptionsForJs',
}

/** Calls an exposed method of a column for a record through the page's `column-method` endpoint. */
export function callColumnMethod<T>(
    props: { name: string; recordKey: string },
    host: Record<string, string>,
    method: string,
    args: Record<string, unknown>,
    signal?: AbortSignal,
): Promise<{ result?: T }> {
    return requestPageData<{ result?: T }>('column-method', {
        method: 'POST',
        body: {
            _column: props.name,
            _record: props.recordKey,
            _columnMethod: method,
            _arguments: args,
            _table: host,
        },
        signal,
    })
}

/** The searchable select column's label of its state, as the select control takes it. */
export function selectColumnOptionLabels(
    value: string | null,
    optionLabel: string | null | undefined,
    isHtmlAllowed: boolean,
): Record<string, Text> {
    return value !== null && optionLabel !== null && optionLabel !== undefined
        ? { [value]: isHtmlAllowed ? { html: optionLabel } : optionLabel }
        : {}
}
