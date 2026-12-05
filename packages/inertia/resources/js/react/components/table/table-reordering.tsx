import { useEffect, useRef, useState, type RefObject } from 'react'
import { requestPageData } from '../../../core/http.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useSortable } from '../../sortable.ts'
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
 * Reordering a table's records while its reorder toggle is on: SortableJS on the records' container (the rows, or
 * the cards of a columns layout), every record being its own handle as in Blade, and the keyboard controls of each
 * record. A new order is shown at once, posted to the page's `reorder` endpoint (`{_order, _dragged, _table}`),
 * announced in the status region, and the table is then reloaded with the order the server saved; if the request
 * fails, the reload shows the server's order again.
 */
export function useRecordReordering<T extends ReorderableRecord>({
    reordering,
    records,
    host,
    containerRef,
    reload,
}: {
    reordering: ReorderingNode | null
    records: T[]
    host: Record<string, string>
    containerRef: RefObject<HTMLElement | null>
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

    const save = async (order: string[], draggedKey: string | null) => {
        if (isSaving) {
            return
        }

        setPendingOrder(order)
        setIsSaving(true)

        try {
            await requestPageData('reorder', {
                method: 'POST',
                body: { _order: order, _dragged: draggedKey, _table: host },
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

    useSortable(containerRef, {
        isEnabled: isReordering && !isSaving,
        itemAttribute: 'data-sortable-item',
        animationDuration: reordering?.animationDuration,
        onReorder: (keys, draggedKey) => void save(keys, draggedKey),
    })

    const move = (key: string, direction: 'up' | 'down') => {
        const order = orderedRecords.map((record) => record.key)
        const index = order.indexOf(key)
        const target = index + (direction === 'up' ? -1 : 1)

        if (index === -1 || target < 0 || target >= order.length) {
            return
        }

        ;[order[index], order[target]] = [order[target], order[index]]

        void save(order, key)
    }

    return { isReordering, isSaving, announcement, orderedRecords, move }
}

/**
 * A record's reorder controls (`generateRecordReorderControlsHtml()`): the drag handle, hidden from assistive
 * technology, the record's position for screen readers, and the visually hidden "Move up" and "Move down" buttons.
 */
export function ReorderControls({
    reordering,
    record,
    position,
    count,
    isSaving,
    onMove,
}: {
    reordering: ReorderingNode
    record: ReorderableRecord
    position: number
    count: number
    isSaving: boolean
    onMove: (direction: 'up' | 'down') => void
}) {
    const label = record.reorderLabel ?? record.key
    const descriptionId = `fi-ta-reorder-${record.key}`

    return (
        <>
            <button
                aria-hidden="true"
                tabIndex={-1}
                className="fi-ta-reorder-handle fi-icon-btn"
                type="button"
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

            <div className="fi-sr-only">
                {(['up', 'down'] as const).map((direction) => {
                    const isDisabled =
                        direction === 'up' ? position === 1 : position === count

                    return (
                        <button
                            key={direction}
                            type="button"
                            aria-describedby={descriptionId}
                            aria-disabled={isSaving || isDisabled}
                            disabled={isDisabled}
                            data-table-reorder-direction={direction}
                            onClick={(event) => {
                                event.stopPropagation()

                                if (!isSaving) {
                                    onMove(direction)
                                }
                            }}
                        >
                            {replacePlaceholders(reordering.labels[direction], {
                                label,
                            })}
                        </button>
                    )
                })}
            </div>
        </>
    )
}
