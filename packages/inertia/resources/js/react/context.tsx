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
import type { ComponentMethodResponse } from '../core/http.ts'

export type PageContextValue = {
    store: FormStore
    errors: Record<string, string | string[]>
    icons: Record<string, IconDefinition>
    url: string
    isSubmitting: boolean
    submit: (handler: string) => void
    refreshSchema: (statePath: string, oldValue: unknown) => void
    setState: (statePath: string, value: unknown) => void
    /**
     * Opens (when it has a modal) or runs an action. `nestingIndex` is the modal the action is in, if any:
     * the action is nested in that modal's action and the ones below it.
     */
    mountAction: (
        mount: {
            name: string
            arguments?: Record<string, unknown>
            context?: Record<string, unknown>
        },
        opensModal: boolean,
        nestingIndex?: number | null,
    ) => void
    callMountedAction: (args?: Record<string, unknown> | null) => void
    unmountAction: (nestingIndex?: number) => void
    /**
     * Visits a URL of this page that only changes query string state (a relation manager tab, an embedded
     * table's search), reloading the page's content and keeping the form state typed so far.
     */
    reloadPage: (url: string, onFinish?: () => void) => void
    /**
     * Calls a method a schema component exposes to the front end (`#[Exposed]` in PHP), such as a select's search,
     * with the page's form state. A component in a modal passes the modal's nesting index, so the open actions are
     * sent and restored first.
     */
    callComponentMethod: <T = unknown>(
        componentKey: string,
        method: string,
        args?: Record<string, unknown> | unknown[],
        nestingIndex?: number | null,
        signal?: AbortSignal,
    ) => Promise<ComponentMethodResponse<T>>
    selectedTableRecords: string[]
    setSelectedTableRecords: (keys: string[]) => void
    [key: string]: any
}

export const PageContext = createContext<PageContextValue | null>(null)

/** The nesting index of the modal a component is rendered in, or `null` outside modals. */
export const ModalLevelContext = createContext<number | null>(null)

export function useModalLevel(): number | null {
    return useContext(ModalLevelContext)
}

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
