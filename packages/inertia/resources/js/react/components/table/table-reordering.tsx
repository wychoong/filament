import { useEffect, useRef, useState } from 'react'
import { requestPageData } from '../../../core/http.ts'
import type { ComponentNode } from '../../../core/types.ts'
import type { SortableItemState, SortableListProps } from '../../sortable.tsx'
import { Icon } from '../icon.tsx'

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

type ReorderableRecord = { key: string; reorderLabel?: string | null }

function replacePlaceholders(
    text: string,
    replacements: Record<string, string | number>,
): string {
    return Object.entries(replacements).reduce(
        (result, [key, value]) => result.replaceAll(`:${key}`, String(value)),
        text,
    )
}

/**
 * Reordering a table's records while its reorder toggle is on, with dnd-kit (see `SortableList`): every record is
 * dragged by the whole row or card, as in Blade, and picked up with the keyboard from its handle. A new order is
 * shown at once, posted to the table's `reorderUrl` (a resource's reorder route) or else the page's `reorder`
 * endpoint (`{_order, _dragged, _table}`), announced in the status
 * region, and the table is then reloaded with the order the server saved; if the request fails, the reload shows
 * the server's order again.
 */
export function useRecordReordering<T extends ReorderableRecord>({
    reordering,
    records,
    host,
    reorderUrl,
    strategy,
    reload,
}: {
    reordering: ReorderingNode | null
    records: T[]
    host: Record<string, string>
    /** A resource's reorder route, which names its table in the URL; without one, the page's `reorder` endpoint. */
    reorderUrl?: string | null
    strategy: 'vertical' | 'grid'
    reload: (onFinish: () => void) => void
}) {
    const isReordering = Boolean(reordering?.isReordering)
    const [pendingOrder, setPendingOrder] = useState<string[] | null>(null)
    const [isSaving, setIsSaving] = useState(false)
    const [announcement, setAnnouncement] = useState('')
    const recordsRef = useRef(records)

    // The server's order replaces the one shown while saving as soon as the table is reloaded.
    useEffect(() => {
        recordsRef.current = records
        setPendingOrder(null)
    }, [records])

    const orderedRecords = pendingOrder
        ? [...records].sort(
              (a, b) =>
                  pendingOrder.indexOf(a.key) - pendingOrder.indexOf(b.key),
          )
        : records

    const save = async (order: string[], draggedKey: string) => {
        if (isSaving) {
            return
        }

        setPendingOrder(order)
        setIsSaving(true)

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

            const dragged = recordsRef.current.find(
                (record) => record.key === draggedKey,
            )

            if (dragged && reordering) {
                setAnnouncement(
                    replacePlaceholders(reordering.labels.moved, {
                        label: dragged.reorderLabel ?? dragged.key,
                        position: order.indexOf(dragged.key) + 1,
                        count: order.length,
                    }),
                )
            }
        } catch {
            // The reload below shows the order the server kept.
        } finally {
            reload(() => setIsSaving(false))
        }
    }

    const labelsByKey = new Map(
        orderedRecords.map((record) => [
            record.key,
            record.reorderLabel ?? record.key,
        ]),
    )

    const sortableList: Omit<SortableListProps, 'children'> = {
        ids: orderedRecords.map((record) => record.key),
        isEnabled: isReordering && !isSaving,
        strategy,
        animationDuration: reordering?.animationDuration,
        getLabel: (key) => labelsByKey.get(key) ?? key,
        // The move itself is announced by the status region once the server has saved it.
        messages: { position: reordering?.labels.position },
        onReorder: (keys, draggedKey) => void save(keys, draggedKey),
    }

    return {
        isReordering,
        isSaving,
        announcement,
        orderedRecords,
        sortableList,
    }
}

/**
 * A record's reorder controls (`generateRecordReorderControlsHtml()`): the handle and the record's position for
 * screen readers. The handle is the keyboard's way in: focused, Space or Enter picks the record up, the arrow keys
 * move it and Space or Enter drops it (Escape puts it back), which replaces Blade's visually hidden "Move up" and
 * "Move down" buttons. A pointer drags the record by any part of its row or card.
 */
export function ReorderControls({
    reordering,
    record,
    position,
    count,
    sortable,
}: {
    reordering: ReorderingNode
    record: ReorderableRecord
    position: number
    count: number
    sortable: SortableItemState
}) {
    const label = record.reorderLabel ?? record.key
    const descriptionId = `fi-ta-reorder-${record.key}`
    const instructionsId = sortable.handleAttributes['aria-describedby']

    return (
        <>
            <button
                ref={sortable.handleRef}
                type="button"
                className="fi-ta-reorder-handle fi-icon-btn"
                {...sortable.handleAttributes}
                {...sortable.keyboardListeners}
                aria-labelledby={descriptionId}
                aria-describedby={
                    typeof instructionsId === 'string'
                        ? instructionsId
                        : undefined
                }
                onClick={(event) => event.stopPropagation()}
            >
                <Icon icon={reordering.handleIcon} />
            </button>

            <span id={descriptionId} className="fi-sr-only">
                {replacePlaceholders(reordering.labels.position, {
                    label,
                    position,
                    count,
                })}
            </span>
        </>
    )
}
