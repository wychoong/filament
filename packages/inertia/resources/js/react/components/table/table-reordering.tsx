import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
    createRecordReordering,
    orderRecords,
    reorderPositionLabel,
    reorderSortableList,
    type ReorderableRecord,
    type ReorderingNode,
} from '../../../core/table-reordering.ts'
import type { SortableItemState, SortableListProps } from '../../sortable.tsx'
import { Icon } from '../icon.tsx'

export type { ReorderingNode }

/**
 * Reordering a table's records while its reorder toggle is on, with dnd-kit (see `SortableList`): every record is
 * dragged by the whole row or card, as in Blade, and picked up with the keyboard from its handle. The order shown,
 * the request and the announcement are the shared core's (`createRecordReordering()`).
 */
export function useRecordReordering<T extends ReorderableRecord>(options: {
    reordering: ReorderingNode | null
    records: T[]
    host: Record<string, string>
    /** A resource's reorder route, which names its table in the URL; without one, the page's `reorder` endpoint. */
    reorderUrl?: string | null
    reload: (onFinish: () => void) => void
}) {
    const optionsRef = useRef(options)
    optionsRef.current = options

    const [controller] = useState(() =>
        createRecordReordering(() => optionsRef.current),
    )
    const state = useSyncExternalStore(
        controller.subscribe,
        controller.getState,
    )

    // The server's order replaces the one shown while saving as soon as the table is reloaded.
    useEffect(() => controller.reset(), [options.records])

    const orderedRecords = orderRecords(options.records, state.pendingOrder)

    const sortableList: Omit<SortableListProps, 'children'> = {
        ...reorderSortableList(
            options.reordering,
            orderedRecords,
            state.isSaving,
        ),
        onReorder: (keys, draggedKey) => void controller.save(keys, draggedKey),
    }

    return {
        isReordering: Boolean(options.reordering?.isReordering),
        isSaving: state.isSaving,
        announcement: state.announcement,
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
    const descriptionId = `fi-ta-reorder-${record.key}`
    const instructionsId = sortable.handleAttributes['aria-describedby']

    return (
        <>
            <button
                ref={sortable.handleRef}
                type="button"
                className="fi-ta-reorder-handle fi-icon-btn"
                {...sortable.handleAttributes}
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
                {reorderPositionLabel(reordering, record, position, count)}
            </span>
        </>
    )
}
