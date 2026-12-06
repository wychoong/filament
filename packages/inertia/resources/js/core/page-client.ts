import type { router as inertiaRouter } from '@inertiajs/core'
import type { FormStore } from './form-store.ts'
import { callComponentMethodRequest, type ComponentMethodResponse } from './http.ts'
import type { IconDefinition } from './types.ts'

/**
 * The request flow of a Filament page, shared by every front-end adapter: how forms are submitted, live fields
 * refreshed, actions opened, run and closed, embedded tables reloaded and component methods called. Each adapter
 * holds a page client per page visit and renders its state (the open modals, whether a write is in flight, the
 * errors a component method raised, the selected table records); the behaviour is defined once, here.
 */

export const ENDPOINT_HEADER = 'X-Filament-Endpoint'

/** The props a request that opens a modal asks for, as an Inertia partial reload. */
export const MODAL_PROPS = ['actions', 'filament', 'errors']

/** The props a visit that only changes query string state reloads (`reloadPage()`). */
export const PAGE_RELOAD_PROPS = ['page', 'widgets', 'filament', 'errors']

export type Router = typeof inertiaRouter

/** An open action, as the server sends it and as the browser names it in requests. */
export type MountedAction = {
    name: string
    arguments?: Record<string, unknown>
    context?: Record<string, unknown>
    data?: Record<string, unknown>
}

/** What the page client needs to know about a modal; adapters keep the rest of the server's modal node. */
export type ModalBase = {
    nestingIndex: number
    cancelParentActionsOnClose?: boolean | string
}

export type ActionsProp<TModal extends ModalBase = ModalBase> = {
    mountedActions: MountedAction[]
    modals: TModal[]
    icons: Record<string, IconDefinition>
    defaultActionParameters?: string[]
    shouldRun?: boolean
}

export type PageClientState<TModal extends ModalBase = ModalBase> = {
    modals: TModal[]
    isSubmitting: boolean
    clientErrors: Record<string, string>
    selectedTableRecords: string[]
}

export type MountRequest = {
    name: string
    arguments?: Record<string, unknown>
    context?: Record<string, unknown>
}

export type PageClient<TModal extends ModalBase = ModalBase> = {
    store: FormStore
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => PageClientState<TModal>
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
    /** Applies the `actions` of a response or of a visit this page did not make itself, such as the first one. */
    applyActions: (actions: ActionsProp<TModal> | undefined | null) => void
    /** Applies the page state of a response, keeping what a `reloadPage()` asked to keep and edits made meanwhile. */
    applyPageState: (
        pageState: Record<string, unknown>,
        extraState?: Record<string, unknown>,
    ) => void
    /** The server's next response replaces the errors a component method raised. */
    clearClientErrors: () => void
    getMountedActions: () => MountedAction[]
    getPageState: () => Record<string, unknown>
}

/**
 * The `_action` field that names an action to the server: its name, context and arguments (and its
 * modal's form data when it is running), with the open actions it is nested in, root first.
 */
export function identifyAction(
    action: MountedAction,
    parents: MountedAction[],
): Record<string, unknown> {
    const level = (entry: MountedAction) => ({
        name: entry.name,
        context: entry.context ?? {},
        arguments: entry.arguments ?? {},
        data: entry.data ?? {},
    })

    return { ...level(action), parents: parents.map(level) }
}

/**
 * How many open actions stay open when the modal at `index` closes: the modals below it, or fewer when it cancels
 * its parents (`cancelParentActions()`: all of them, or up to the named parent).
 */
export function remainingActionsAfterClosing(
    stack: MountedAction[],
    modals: ModalBase[],
    index: number,
): number {
    const cancelParents = modals.find(
        (modal) => modal.nestingIndex === index,
    )?.cancelParentActionsOnClose

    if (cancelParents === true) {
        return 0
    }

    if (typeof cancelParents === 'string') {
        const parentIndex = stack.findIndex(
            (action) => action.name === cancelParents,
        )

        return parentIndex >= 0 ? parentIndex : index
    }

    return index
}

/**
 * The URL without the parameters that open an action from the URL (`?action=…`), or `null` when it has none.
 */
export function urlWithoutParameters(
    href: string,
    parameters: string[],
): string | null {
    const url = new URL(href)
    const names = [...url.searchParams.keys()]
    const isParameter = (name: string) =>
        parameters.some(
            (parameter) =>
                name === parameter || name.startsWith(`${parameter}[`),
        )

    if (!names.some(isParameter)) {
        return null
    }

    for (const name of names.filter(isParameter)) {
        url.searchParams.delete(name)
    }

    return url.toString()
}

export function createPageClient<TModal extends ModalBase = ModalBase>({
    router,
    store,
    initialModals = [],
}: {
    router: Router
    store: FormStore
    initialModals?: TModal[]
}): PageClient<TModal> {
    let snapshot: PageClientState<TModal> = {
        modals: initialModals,
        isSubmitting: false,
        clientErrors: {},
        selectedTableRecords: [],
    }

    const listeners = new Set<() => void>()

    const update = (changes: Partial<PageClientState<TModal>>) => {
        snapshot = { ...snapshot, ...changes }

        for (const listener of [...listeners]) {
            listener()
        }
    }

    // Edits made while a request is in flight are applied again on top of the state it returns. They are
    // kept until the next request starts, as a response can be applied more than once.
    let pendingRequests = 0
    const editsDuringRequest = new Map<string, unknown>()

    // The form state to keep through a visit that reloads the page's content without submitting it (`reloadPage()`).
    let stateToKeep: Record<string, unknown> | null = null

    let defaultActionParameters: string[] = []

    const replayEdits = (prefix?: string) => {
        for (const [statePath, value] of editsDuringRequest) {
            if (!prefix || statePath.startsWith(prefix)) {
                store.set(statePath, value)
            }
        }
    }

    const getMountedActions = () =>
        (store.get('mountedActions') ?? []) as MountedAction[]

    const getPageState = () => {
        const { mountedActions: _mountedActions, ...state } = store.getState()

        return state
    }

    /**
     * Removes the parameters that opened modals from the URL (`?action=…`) once those modals are closed, so
     * reloading the page does not open them again.
     */
    const forgetDefaultActionParameters = () => {
        const url = urlWithoutParameters(
            window.location.href,
            defaultActionParameters,
        )

        if (url === null) {
            return
        }

        router.replace({ url, preserveState: true, preserveScroll: true })
    }

    const applyActions = (actions: ActionsProp<TModal> | undefined | null) => {
        const mountedActions = actions?.mountedActions ?? []

        defaultActionParameters = actions?.defaultActionParameters ?? []

        store.set('mountedActions', mountedActions)
        update({ modals: actions?.modals ?? [] })
        replayEdits('mountedActions.')

        if (mountedActions.length === 0) {
            forgetDefaultActionParameters()
        }
    }

    const visitCallbacks = (isWrite: boolean) => ({
        onStart: () => {
            pendingRequests++
            editsDuringRequest.clear()
            update({ isSubmitting: isWrite })
        },
        onFinish: () => {
            pendingRequests--
            update({ isSubmitting: false })
        },
    })

    /**
     * Posts to the page's own URL, as in the address bar, so query string state (such as a table's)
     * applies. The response is the page as the request left it, or a redirect.
     */
    const post = (
        endpoint: 'submit' | 'schema' | 'action',
        data: Record<string, unknown>,
        onSuccess?: () => void,
    ) => {
        router.post(
            window.location.href,
            {
                ...data,
                _state: getPageState(),
                _selectedTableRecords: snapshot.selectedTableRecords,
            } as never,
            {
                headers: { [ENDPOINT_HEADER]: endpoint },
                preserveScroll: true,
                preserveState: true,
                ...visitCallbacks(endpoint !== 'schema'),
                // A response whose `actions` prop equals the previous one may not update it, so the actions are
                // applied from the response itself.
                onSuccess: (response) => {
                    applyActions(
                        (response.props as { actions?: ActionsProp<TModal> })
                            .actions,
                    )
                    onSuccess?.()
                },
            },
        )
    }

    /**
     * Runs an action: its name, context, arguments and modal form data, with the open actions it is
     * nested in, are posted to the page. Records it ran on, such as deleted ones, are no longer selected.
     */
    const runAction = (
        action: MountedAction,
        parents: MountedAction[],
        callArguments?: Record<string, unknown> | null,
    ) =>
        post(
            'action',
            {
                _action: identifyAction(action, parents),
                _arguments: callArguments ?? {},
            },
            () => update({ selectedTableRecords: [] }),
        )

    /**
     * Opens an action's modal with a partial reload (`GET`) of the `actions` prop, without changing the
     * URL in the address bar. An action that turns out to have no modal is run instead.
     */
    const openAction = (action: MountedAction, parents: MountedAction[]) => {
        const query: Record<string, string> = {
            _action: JSON.stringify(identifyAction(action, parents)),
        }

        // Closures of a schema component's action can read the form it belongs to.
        if (action.context?.schemaComponent) {
            query._state = JSON.stringify(getPageState())
        }

        if (action.context?.bulk) {
            query._selectedTableRecords = JSON.stringify(
                snapshot.selectedTableRecords,
            )
        }

        router.get(window.location.href, query, {
            headers: { [ENDPOINT_HEADER]: 'action' },
            only: MODAL_PROPS,
            preserveUrl: true,
            preserveState: true,
            preserveScroll: true,
            replace: true,
            ...visitCallbacks(false),
            onSuccess: (response) => {
                const nextActions = (
                    response.props as { actions?: ActionsProp<TModal> }
                ).actions

                applyActions(nextActions)

                if (nextActions?.shouldRun) {
                    runAction(action, parents)
                }
            },
        })
    }

    return {
        store,
        subscribe: (listener) => {
            listeners.add(listener)

            return () => {
                listeners.delete(listener)
            }
        },
        getSnapshot: () => snapshot,
        submit: (handler) => post('submit', { _method_name: handler }),
        refreshSchema: (statePath, oldValue) => {
            const stack = getMountedActions()

            // A live field in a modal is sent with the open actions, which the server restores first.
            post('schema', {
                _updated: statePath,
                _old: oldValue ?? null,
                ...(statePath.startsWith('mountedActions.') && stack.length > 0
                    ? {
                          _action: identifyAction(
                              stack[stack.length - 1],
                              stack.slice(0, -1),
                          ),
                      }
                    : {}),
            })
        },
        setState: (statePath, value) => {
            store.set(statePath, value)

            if (pendingRequests > 0) {
                editsDuringRequest.set(statePath, value)
            } else {
                editsDuringRequest.delete(statePath)
            }
        },
        mountAction: (mount, opensModal, nestingIndex = null) => {
            // An action in a modal is nested in that modal's action and the ones below it.
            const parents =
                nestingIndex === null
                    ? []
                    : getMountedActions().slice(0, nestingIndex + 1)

            if (opensModal) {
                openAction(mount, parents)
            } else {
                runAction(mount, parents)
            }
        },
        callMountedAction: (args) => {
            const stack = getMountedActions()
            const action = stack[stack.length - 1]

            if (action) {
                runAction(action, stack.slice(0, -1), args)
            }
        },
        unmountAction: (nestingIndex) => {
            const stack = getMountedActions()
            const index = nestingIndex ?? stack.length - 1

            if (index < 0) {
                return
            }

            const length = remainingActionsAfterClosing(
                stack,
                snapshot.modals,
                index,
            )

            store.set('mountedActions', stack.slice(0, length))
            update({
                modals: snapshot.modals.filter(
                    (modal) => modal.nestingIndex < length,
                ),
            })

            if (length === 0) {
                forgetDefaultActionParameters()
            }
        },
        reloadPage: (url, onFinish) => {
            stateToKeep = getPageState()
            let isSuccessful = false

            router.get(
                url,
                {},
                {
                    only: PAGE_RELOAD_PROPS,
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                    onSuccess: () => {
                        isSuccessful = true
                    },
                    onFinish: () => {
                        // The kept state is applied with the new page state; a visit that failed must not apply it later.
                        if (!isSuccessful) {
                            stateToKeep = null
                        }

                        onFinish?.()
                    },
                },
            )
        },
        callComponentMethod: (
            componentKey,
            method,
            args = {},
            nestingIndex = null,
            signal,
        ) => {
            const stack = getMountedActions()
            const level =
                nestingIndex === null
                    ? null
                    : Math.min(nestingIndex, stack.length - 1)

            return callComponentMethodRequest<any>(
                {
                    _component: componentKey,
                    _componentMethod: method,
                    _arguments: args,
                    _state: getPageState(),
                    ...(level !== null && level >= 0
                        ? {
                              _action: identifyAction(
                                  stack[level],
                                  stack.slice(0, level),
                              ),
                          }
                        : {}),
                },
                signal,
            ).then((response) => {
                // Validation errors of a component method (such as a wizard step's) are shown like a submit's.
                update({
                    clientErrors: response.errors
                        ? Object.fromEntries(
                              Object.entries(response.errors).map(
                                  ([path, messages]) => [path, messages[0]],
                              ),
                          )
                        : {},
                })

                return response
            })
        },
        setSelectedTableRecords: (keys) =>
            update({ selectedTableRecords: keys }),
        applyActions,
        applyPageState: (pageState, extraState = {}) => {
            store.replace({
                ...pageState,
                ...extraState,
                ...(stateToKeep ?? {}),
                mountedActions: store.get('mountedActions') ?? [],
            })

            stateToKeep = null

            replayEdits()
        },
        clearClientErrors: () => {
            if (Object.keys(snapshot.clientErrors).length > 0) {
                update({ clientErrors: {} })
            }
        },
        getMountedActions,
        getPageState,
    }
}
