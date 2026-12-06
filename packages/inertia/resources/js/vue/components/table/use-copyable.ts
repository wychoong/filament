import { onBeforeUnmount, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { createCopyable, type CopyableData } from '../../../core/copyable.ts'

/**
 * The copy behaviour of `filamentCopyable` (`createCopyable()` in the shared core), with the attributes and
 * listeners for the element a press copies from.
 */
export function useCopyable(
    copyable: MaybeRefOrGetter<CopyableData | null | undefined>,
    isStandalone: MaybeRefOrGetter<boolean>,
) {
    const feedback = ref<string | null>(null)
    const behaviour = createCopyable(
        () => toValue(copyable),
        () => toValue(isStandalone),
        (message) => {
            feedback.value = message
        },
    )

    onBeforeUnmount(() => behaviour.dispose())

    const triggerAttributes = () => {
        const data = toValue(copyable)

        if (!data) {
            return {}
        }

        const standalone = toValue(isStandalone)

        return {
            role: standalone ? 'button' : undefined,
            tabindex: standalone ? 0 : undefined,
            'aria-label': standalone ? data.label : undefined,
            onClick: behaviour.copy,
            onKeydown: behaviour.onKeyDown,
            onKeyup: behaviour.onKeyUp,
        }
    }

    return { feedback, triggerAttributes }
}
