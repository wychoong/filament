import { computed, onScopeDispose, shallowRef, useId, watch } from 'vue'
import {
    createEditableCell,
    editableCellAccessibility,
    type EditableCellProps,
} from '../../../core/editable-cell.ts'
import type { Text } from '../../../core/types.ts'
import { useTable } from './table-context.ts'

/**
 * The state of an editable cell (`createEditableCell()` in the shared core): the value shown, the last save's error
 * and status, and whether a save is in flight; rendered with `EditableFeedback`.
 */
export function useEditableCell(getProps: () => EditableCellProps) {
    const table = useTable()
    const cell = createEditableCell(getProps, () => table)
    const current = shallowRef(cell.getState())
    const errorId = `fi-editable-${useId()}`

    onScopeDispose(
        cell.subscribe(() => {
            current.value = cell.getState()
        }),
    )

    watch(
        () => getProps().state,
        () => cell.serverStateChanged(),
    )

    return {
        current,
        errorId,
        save: cell.save,
        setState: cell.setState,
        clearError: cell.clearError,
        isDisabled: computed(
            () => getProps().isDisabled || current.value.isLoading,
        ),
        // The tooltip is the column's own, replaced by the error while there is one.
        tooltip: computed(
            () => (current.value.error ?? getProps().tooltip) as Text,
        ),
        accessibility: computed(() =>
            editableCellAccessibility(getProps(), current.value, errorId),
        ),
    }
}
