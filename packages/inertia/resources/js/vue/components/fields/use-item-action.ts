import type { ActionNode } from '../../../core/actions.ts'
import { itemActionMount } from '../../../core/items.ts'
import { useModalLevel, usePage } from '../../context.ts'

/**
 * Runs one of a repeater's or builder's own actions (add, delete, clone, move, reorder) through the page's action
 * endpoint, so the server changes the items as it does under Livewire; `extraArguments` are added to the action's
 * own (the block to add, the new order).
 */
export function useRunItemAction() {
    const page = usePage()
    const nestingIndex = useModalLevel()

    return (
        action: ActionNode,
        extraArguments: Record<string, unknown> = {},
    ) => {
        const mount = itemActionMount(action, extraArguments)

        if (mount) {
            page.mountAction(mount, action.opensModal, nestingIndex)
        }
    }
}
