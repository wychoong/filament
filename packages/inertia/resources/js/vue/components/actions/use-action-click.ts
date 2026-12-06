import { router } from '@inertiajs/core'
import { onBeforeUnmount, onMounted, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import {
    type ActionNode,
    listenToKeyBindings,
    performActionClick,
} from '../../../core/actions.ts'
import { useModalLevel, usePage } from '../../context.ts'

/**
 * What a click on an action does (`performActionClick()` in the shared core): visit or post to its URL, run its
 * JavaScript, close the modal it is in, run the open action, or open (when it has a modal) or run the action itself.
 */
export function useActionClick(
    node: MaybeRefOrGetter<ActionNode>,
    handleClick?: () => (() => void) | undefined,
    onClicked?: () => (() => void) | undefined,
): (event?: Event) => void {
    const page = usePage()
    const nestingIndex = useModalLevel()

    return (event?: Event) =>
        performActionClick(toValue(node), {
            page,
            router,
            nestingIndex,
            event,
            handleClick: handleClick?.(),
            onClicked: onClicked?.(),
        })
}

/**
 * Clicks the action's element when one of its key bindings is pressed, while it is mounted and enabled.
 */
export function useKeyBindings(
    keyBindings: () => string[],
    element: Ref<HTMLElement | null>,
): void {
    let stop = () => {}

    const listen = () => {
        stop()
        stop = listenToKeyBindings(keyBindings(), () => element.value)
    }

    onMounted(listen)
    watch(() => keyBindings().join(','), listen)
    onBeforeUnmount(() => stop())
}
