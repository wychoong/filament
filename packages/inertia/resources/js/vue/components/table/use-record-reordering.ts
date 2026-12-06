import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import {
    createRecordReordering,
    orderRecords,
    reorderSortableList,
    type ReorderableRecord,
    type ReorderingNode,
} from '../../../core/table-reordering.ts'

/**
 * Reordering a table's records while its reorder toggle is on (`createRecordReordering()` in the shared core): the
 * order shown while saving, the request, the announcement, and the sortable list's settings.
 */
export function useRecordReordering<T extends ReorderableRecord>(
    getOptions: () => {
        reordering: ReorderingNode | null
        records: T[]
        host: Record<string, string>
        reorderUrl?: string | null
        reload: (onFinish: () => void) => void
    },
) {
    const controller = createRecordReordering(getOptions)
    const state = shallowRef(controller.getState())

    onScopeDispose(
        controller.subscribe(() => {
            state.value = controller.getState()
        }),
    )

    // The server's order replaces the one shown while saving as soon as the table is reloaded.
    watch(
        () => getOptions().records,
        () => controller.reset(),
    )

    const orderedRecords = computed(() =>
        orderRecords(getOptions().records, state.value.pendingOrder),
    )

    const sortableList = computed(() =>
        reorderSortableList(
            getOptions().reordering,
            orderedRecords.value,
            state.value.isSaving,
        ),
    )

    return {
        state,
        orderedRecords,
        sortableList,
        save: (keys: string[], draggedKey: string) =>
            void controller.save(keys, draggedKey),
    }
}
