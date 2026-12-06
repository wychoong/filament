import { router, usePage as useInertiaPage } from '@inertiajs/vue3'
import {
    computed,
    onBeforeUnmount,
    provide,
    shallowRef,
    watch,
    type ShallowRef,
} from 'vue'
import { createFormStore } from '../core/form-store.ts'
import {
    type ActionsProp,
    createPageClient,
    type ModalBase,
    type PageClient,
    type PageClientState,
} from '../core/page-client.ts'
import type { IconDefinition, PageNode } from '../core/types.ts'
import { PAGE_CONTEXT, type PageContextValue } from './context.ts'

export type PageProps = {
    page: PageNode
    actions?: ActionsProp<any> | null
    table?: ({ filters?: { statePath: string; state?: unknown } | null; icons?: Record<string, IconDefinition> } & Record<string, any>) | null
}

/**
 * The state of the table's filters form, at its state path in the page's store.
 */
function getTableFiltersState(
    table: PageProps['table'],
): Record<string, unknown> {
    if (!table?.filters) {
        return {}
    }

    return { [table.filters.statePath]: table.filters.state ?? {} }
}

/**
 * Holds the page client (`core/page-client.ts`) of the current page visit, renders its state reactively and provides
 * it to the page's components. A visit to another URL starts a new client, as the React adapter does.
 */
export function providePageContext(props: PageProps): {
    context: PageContextValue
    snapshot: ShallowRef<PageClientState<any>>
} {
    const inertiaPage = useInertiaPage<{
        errors?: Record<string, string | string[]>
        filament?: { icons?: Record<string, IconDefinition> }
    }>()

    const makeClient = (): PageClient<ModalBase & Record<string, any>> =>
        createPageClient({
            router,
            store: createFormStore({
                ...props.page.state,
                ...getTableFiltersState(props.table),
                mountedActions: props.actions?.mountedActions ?? [],
            }),
            initialModals: props.actions?.modals ?? [],
        })

    const client = shallowRef(makeClient())
    const snapshot = shallowRef(client.value.getSnapshot())
    const version = shallowRef(0)
    const extraIcons = shallowRef<Record<string, IconDefinition>>({})

    let disconnect = () => {}

    const connect = (pageClient: PageClient<any>) => {
        disconnect()

        const stopClient = pageClient.subscribe(() => {
            snapshot.value = pageClient.getSnapshot()
        })
        const stopStore = pageClient.store.subscribe(() => {
            version.value++
        })

        snapshot.value = pageClient.getSnapshot()
        version.value++

        disconnect = () => {
            stopClient()
            stopStore()
        }
    }

    connect(client.value)

    onBeforeUnmount(() => disconnect())

    watch(
        () => props.page.url,
        () => {
            client.value = makeClient()
            connect(client.value)
        },
    )

    // Errors from the server's next response replace the ones a component method raised.
    watch(
        () => inertiaPage.props.errors,
        () => client.value.clearClientErrors(),
    )

    watch(
        () => props.page.state,
        (state) =>
            client.value.applyPageState(state, getTableFiltersState(props.table)),
    )

    // The filters form shows the filters the table was loaded with.
    watch(
        () => props.table?.filters?.state,
        () => {
            for (const [statePath, value] of Object.entries(
                getTableFiltersState(props.table),
            )) {
                client.value.store.set(statePath, value)
            }
        },
    )

    // Applies the actions of a visit this page did not make itself, such as the first one.
    watch(
        () => props.actions,
        (actions) => client.value.applyActions(actions),
        { immediate: true },
    )

    const errors = computed(() => ({
        ...(inertiaPage.props.errors ?? {}),
        ...snapshot.value.clientErrors,
    }))

    const icons = computed(() => ({
        ...inertiaPage.props.filament?.icons,
        ...props.page.icons,
        ...props.actions?.icons,
        ...props.table?.icons,
        ...extraIcons.value,
    }))

    const context: PageContextValue = {
        get store() {
            return client.value.store
        },
        get version() {
            return version.value
        },
        get errors() {
            return errors.value
        },
        get icons() {
            return icons.value
        },
        get url() {
            return props.page.url
        },
        get isSubmitting() {
            return snapshot.value.isSubmitting
        },
        get selectedTableRecords() {
            return snapshot.value.selectedTableRecords
        },
        submit: (handler) => client.value.submit(handler),
        refreshSchema: (statePath, oldValue) =>
            client.value.refreshSchema(statePath, oldValue),
        setState: (statePath, value) => client.value.setState(statePath, value),
        mountAction: (mount, opensModal, nestingIndex) =>
            client.value.mountAction(mount, opensModal, nestingIndex),
        callMountedAction: (args) => client.value.callMountedAction(args),
        unmountAction: (nestingIndex) => client.value.unmountAction(nestingIndex),
        reloadPage: (url, onFinish) => client.value.reloadPage(url, onFinish),
        callComponentMethod: (componentKey, method, args, nestingIndex, signal) =>
            client.value.callComponentMethod(
                componentKey,
                method,
                args,
                nestingIndex,
                signal,
            ),
        setSelectedTableRecords: (keys) =>
            client.value.setSelectedTableRecords(keys),
        addIcons: (nextIcons) => {
            if (Object.keys(nextIcons).some((name) => !(name in icons.value))) {
                extraIcons.value = { ...extraIcons.value, ...nextIcons }
            }
        },
    }

    provide(PAGE_CONTEXT, context)

    return { context, snapshot }
}
