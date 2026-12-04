import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useSyncExternalStore,
} from 'react'
import {
    evaluate,
    getPath,
    type Expression,
    type FormStore,
    type IconDefinition,
} from '../core/index.ts'

export type PageContextValue = {
    store: FormStore
    errors: Record<string, string | string[]>
    icons: Record<string, IconDefinition>
    url: string
    isSubmitting: boolean
    submit: (handler: string) => void
    refreshSchema: (statePath: string, oldValue: unknown) => void
    setState: (statePath: string, value: unknown) => void
    mountAction: (
        mount: {
            name: string
            arguments?: Record<string, unknown>
            context?: Record<string, unknown>
        },
        opensModal: boolean,
    ) => void
    callMountedAction: (args?: Record<string, unknown> | null) => void
    unmountAction: (nestingIndex?: number) => void
    selectedTableRecords: string[]
    setSelectedTableRecords: (keys: string[]) => void
    [key: string]: any
}

export const PageContext = createContext<PageContextValue | null>(null)

export function usePage(): PageContextValue {
    const context = useContext(PageContext)

    if (!context) {
        throw new Error(
            'Filament components must be rendered inside a Filament page.',
        )
    }

    return context
}

/**
 * The state at one path of the page's form store, and a setter for it.
 */
export function useFieldState<T = unknown>(
    statePath: string | null,
): [T, (value: T) => void] {
    const { store, setState } = usePage()

    const value = useSyncExternalStore(store.subscribe, () =>
        statePath ? store.get(statePath) : undefined,
    ) as T

    const setValue = useCallback(
        (nextValue: T) => {
            if (statePath) {
                setState(statePath, nextValue)
            }
        },
        [setState, statePath],
    )

    return [value, setValue]
}

/**
 * Whether a client-side condition holds for the current form state. Without a condition, `true`.
 */
export function useCondition(
    expression: Expression | null | undefined,
): boolean {
    const { store } = usePage()

    const state = useSyncExternalStore(store.subscribe, store.getState)

    return useMemo(() => evaluate(expression, state), [expression, state])
}

export function useFieldError(statePath: string | null): string | null {
    const { errors } = usePage()

    if (!statePath) {
        return null
    }

    const error = errors[statePath]

    if (Array.isArray(error)) {
        return error[0] ?? null
    }

    return error ?? null
}

export { getPath }
