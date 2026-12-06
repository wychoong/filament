import { requestPageData } from './http.ts'
import type { ComponentNode } from './types.ts'

/** A table's reordering settings (`table.reordering`), sent only when the table is reorderable. */
export type ReorderingNode = {
    isReordering: boolean
    triggerAction: ComponentNode
    animationDuration: number
    indicator: string
    handleIcon: string | null
    labels: {
        position: string
        moved: string
        up: string
        down: string
    }
}

export type ReorderableRecord = { key: string; reorderLabel?: string | null }

export function replacePlaceholders(
    text: string,
    replacements: Record<string, string | number>,
): string {
    return Object.entries(replacements).reduce(
        (result, [key, value]) => result.replaceAll(`:${key}`, String(value)),
        text,
    )
}

/** The records in the order being saved, or as the server sent them. */
export function orderRecords<T extends ReorderableRecord>(
    records: T[],
    pendingOrder: string[] | null,
): T[] {
    return pendingOrder
        ? [...records].sort(
              (a, b) =>
                  pendingOrder.indexOf(a.key) - pendingOrder.indexOf(b.key),
          )
        : records
}

/** A record's position for screen readers (`:label, position :position of :count`). */
export function reorderPositionLabel(
    reordering: ReorderingNode,
    record: ReorderableRecord,
    position: number,
    count: number,
): string {
    return replacePlaceholders(reordering.labels.position, {
        label: record.reorderLabel ?? record.key,
        position,
        count,
    })
}

export type RecordReorderingState = {
    pendingOrder: string[] | null
    isSaving: boolean
    announcement: string
}

/**
 * Reordering a table's records while its reorder toggle is on, shared by the adapters: a new order is shown at once
 * (`pendingOrder`), posted to the table's `reorderUrl` (a resource's reorder route) or else the page's `reorder`
 * endpoint (`{_order, _dragged, _table}`), announced (`announcement`, for the table's status region), and the table
 * is then reloaded with the order the server saved; if the request fails, the reload shows the server's order again.
 * The adapter calls `reset()` when the table's records change (the server's order replaces the one shown), and reads
 * the state through `getState()` / `subscribe()`.
 */
export function createRecordReordering(
    getOptions: () => {
        reordering: ReorderingNode | null
        records: ReorderableRecord[]
        host: Record<string, string>
        /** A resource's reorder route, which names its table in the URL; without one, the page's `reorder` endpoint. */
        reorderUrl?: string | null
        reload: (onFinish: () => void) => void
    },
) {
    let state: RecordReorderingState = {
        pendingOrder: null,
        isSaving: false,
        announcement: '',
    }
    const listeners = new Set<() => void>()

    const setState = (changes: Partial<RecordReorderingState>) => {
        state = { ...state, ...changes }
        listeners.forEach((listener) => listener())
    }

    return {
        getState: () => state,
        subscribe: (listener: () => void) => {
            listeners.add(listener)

            return () => {
                listeners.delete(listener)
            }
        },
        reset: () => {
            if (state.pendingOrder !== null) {
                setState({ pendingOrder: null })
            }
        },
        save: async (order: string[], draggedKey: string) => {
            if (state.isSaving) {
                return
            }

            const { reordering, host, reorderUrl } = getOptions()

            setState({ pendingOrder: order, isSaving: true })

            try {
                // The endpoint header also goes to a reorder route: Laravel's global middleware (string trimming) runs
                // before routing, and skips requests that name a Filament endpoint.
                await requestPageData('reorder', {
                    method: 'POST',
                    url: reorderUrl,
                    body: reorderUrl
                        ? { _order: order, _dragged: draggedKey }
                        : { _order: order, _dragged: draggedKey, _table: host },
                })

                const dragged = getOptions().records.find(
                    (record) => record.key === draggedKey,
                )

                if (dragged && reordering) {
                    setState({
                        announcement: replacePlaceholders(
                            reordering.labels.moved,
                            {
                                label: dragged.reorderLabel ?? dragged.key,
                                position: order.indexOf(dragged.key) + 1,
                                count: order.length,
                            },
                        ),
                    })
                }
            } catch {
                // The reload below shows the order the server kept.
            } finally {
                getOptions().reload(() => setState({ isSaving: false }))
            }
        },
    }
}

/**
 * The sortable list's settings while reordering: every record by its key, enabled while not saving, labelled for
 * the announcements, which only announce positions (the move itself is announced by the table once the server has
 * saved it).
 */
export function reorderSortableList(
    reordering: ReorderingNode | null,
    orderedRecords: ReorderableRecord[],
    isSaving: boolean,
): {
    ids: string[]
    isEnabled: boolean
    animationDuration: number | undefined
    getLabel: (key: string) => string
    messages: { position: string | undefined }
} {
    const labelsByKey = new Map(
        orderedRecords.map((record) => [
            record.key,
            record.reorderLabel ?? record.key,
        ]),
    )

    return {
        ids: orderedRecords.map((record) => record.key),
        isEnabled: Boolean(reordering?.isReordering) && !isSaving,
        animationDuration: reordering?.animationDuration,
        getLabel: (key) => labelsByKey.get(key) ?? key,
        messages: { position: reordering?.labels.position },
    }
}
