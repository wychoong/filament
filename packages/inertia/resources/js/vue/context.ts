import {
    computed,
    inject,
    toValue,
    type ComputedRef,
    type InjectionKey,
    type MaybeRefOrGetter,
} from 'vue'
import {
    evaluate,
    type Expression,
    type FormStore,
    type IconDefinition,
} from '../core/index.ts'
import type { ComponentMethodResponse } from '../core/http.ts'
import type { MountRequest } from '../core/page-client.ts'

/**
 * What components read from the page they are rendered in: the page client's state and methods
 * (`core/page-client.ts`). The values are getters over reactive state, so reading them in a template or a
 * `computed()` tracks them; `version` changes whenever the form store does.
 */
export type PageContextValue = {
    readonly store: FormStore
    readonly version: number
    readonly errors: Record<string, string | string[]>
    readonly icons: Record<string, IconDefinition>
    readonly url: string
    readonly isSubmitting: boolean
    readonly selectedTableRecords: string[]
    submit: (handler: string) => void
    refreshSchema: (statePath: string, oldValue: unknown) => void
    setState: (statePath: string, value: unknown) => void
    mountAction: (
        mount: MountRequest,
        opensModal: boolean,
        nestingIndex?: number | null,
    ) => void
    callMountedAction: (args?: Record<string, unknown> | null) => void
    unmountAction: (nestingIndex?: number) => void
    reloadPage: (url: string, onFinish?: () => void) => void
    callComponentMethod: <T = unknown>(
        componentKey: string,
        method: string,
        args?: Record<string, unknown> | unknown[],
        nestingIndex?: number | null,
        signal?: AbortSignal,
    ) => Promise<ComponentMethodResponse<T>>
    setSelectedTableRecords: (keys: string[]) => void
    /** Merges icons that arrive outside the page's own props (a deferred widget's) into the page's icon map. */
    addIcons: (icons: Record<string, IconDefinition>) => void
    [key: string]: any
}

export const PAGE_CONTEXT: InjectionKey<PageContextValue> =
    Symbol('filament-page')

/** The nesting index of the modal a component is rendered in, or `null` outside modals. */
export const MODAL_LEVEL: InjectionKey<number | null> = Symbol(
    'filament-modal-level',
)

export function usePage(): PageContextValue {
    const context = inject(PAGE_CONTEXT, null)

    if (!context) {
        throw new Error(
            'Filament components must be rendered inside a Filament page.',
        )
    }

    return context
}

export function useModalLevel(): number | null {
    return inject(MODAL_LEVEL, null)
}

/**
 * The state at one path of the page's form store, and a setter for it.
 */
export function useFieldState<T = unknown>(
    statePath: MaybeRefOrGetter<string | null | undefined>,
): [ComputedRef<T>, (value: T) => void] {
    const page = usePage()

    const value = computed(() => {
        // Read so the value follows the store.
        void page.version

        const path = toValue(statePath)

        return (path ? page.store.get(path) : undefined) as T
    })

    const setValue = (nextValue: T) => {
        const path = toValue(statePath)

        if (path) {
            page.setState(path, nextValue)
        }
    }

    return [value, setValue]
}

/**
 * Whether a client-side condition holds for the current form state. Without a condition, `true`.
 */
export function useCondition(
    expression: MaybeRefOrGetter<Expression | null | undefined>,
): ComputedRef<boolean> {
    const page = usePage()

    return computed(() => {
        void page.version

        return evaluate(toValue(expression), page.store.getState())
    })
}

export function useFieldError(
    statePath: MaybeRefOrGetter<string | null | undefined>,
): ComputedRef<string | null> {
    const page = usePage()

    return computed(() => {
        const path = toValue(statePath)

        if (!path) {
            return null
        }

        const error = page.errors[path]

        if (Array.isArray(error)) {
            return error[0] ?? null
        }

        return error ?? null
    })
}
