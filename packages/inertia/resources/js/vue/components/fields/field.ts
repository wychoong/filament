import { computed, onBeforeUnmount, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { createLiveUpdater } from '../../../core/live.ts'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError, usePage } from '../../context.ts'

/**
 * Sends a live field's change to the server (`->live()` in PHP) through the shared `createLiveUpdater()`.
 */
export function useLiveUpdates(node: MaybeRefOrGetter<ComponentNode>) {
    const page = usePage()
    const updater = createLiveUpdater(
        () => toValue(node),
        (statePath, oldValue) => page.refreshSchema(statePath, oldValue),
    )

    onBeforeUnmount(() => updater.dispose())

    return { onChange: updater.onChange, onBlur: updater.onBlur }
}

/**
 * `aria-describedby` and `aria-invalid` for a field's input, as `Field::getAccessibilityAttributes()`.
 */
export function useAccessibilityAttributes(
    node: MaybeRefOrGetter<ComponentNode>,
): ComputedRef<Record<string, string | undefined>> {
    const error = useFieldError(() => toValue(node).statePath)

    return computed(() => {
        const { props } = toValue(node)
        const ids: string[] = [...(props.descriptionIds ?? [])]

        if (error.value) {
            ids.splice(
                ids.length && isFilled(props.requiredDescription) ? ids.length - 1 : ids.length,
                0,
                `${props.id}-error`,
            )
        }

        return {
            'aria-describedby': ids.length ? ids.join(' ') : undefined,
            'aria-invalid': error.value ? 'true' : undefined,
        }
    })
}

/**
 * Whether the field has an inline prefix or suffix, which gives its input the `fi-input-has-inline-*` classes.
 */
export function useInlineAffixes(node: MaybeRefOrGetter<ComponentNode>) {
    return computed(() => {
        const { props } = toValue(node)

        return {
            hasInlinePrefix:
                Boolean(props.isPrefixInline) &&
                ((props.prefixActions ?? []).length > 0 ||
                    Boolean(props.prefixIcon) ||
                    isFilled(props.prefixLabel)),
            hasInlineSuffix:
                Boolean(props.isSuffixInline) &&
                ((props.suffixActions ?? []).length > 0 ||
                    Boolean(props.suffixIcon) ||
                    isFilled(props.suffixLabel)),
        }
    })
}

export function toInputValue(value: unknown): string {
    if (value === null || value === undefined) {
        return ''
    }

    return String(value)
}

export type ClientActionHandlers = Partial<
    Record<'copy' | 'showPassword' | 'hidePassword', () => void>
> & {
    /** Hides an action rendered by the browser, such as "Show password" while the password is shown. */
    isHidden?: (clientAction: string | null) => boolean
}
