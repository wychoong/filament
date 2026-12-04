import { Link, router, usePage as useInertiaPage } from '@inertiajs/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
    type ComponentNode,
    createFormStore,
    type NotificationNode,
    type PageNode,
    type Text,
} from '../../core/index.ts'
import { Action } from '../components/actions/action.tsx'
import { Modals, type ModalNode } from '../components/actions/modals.tsx'
import { Icon } from '../components/icon.tsx'
import { Notifications } from '../components/notifications.tsx'
import { MissingView } from '../components/missing.tsx'
import { Schema } from '../components/schema.tsx'
import type { TableNode } from '../components/table/table.tsx'
import { PageContext, type PageContextValue } from '../context.tsx'
import {
    PanelLayout,
    SimpleLayout,
    type LayoutNode,
} from '../layout/panel-layout.tsx'
import { classNames, isFilled, textProps } from '../utilities.tsx'

export const ENDPOINT_HEADER = 'X-Filament-Endpoint'

/** The props a request that only opens a modal asks for, as an Inertia partial reload. */
const MODAL_PROPS = ['actions', 'filament', 'errors']

export type MountedAction = {
    name: string
    arguments?: Record<string, unknown>
    context?: Record<string, unknown>
    data?: Record<string, unknown>
}

type ActionsProp = {
    mountedActions: MountedAction[]
    modals: ModalNode[]
    icons: PageNode['icons']
}

type SharedProps = {
    filament: {
        panel: {
            id: string
            brandName: unknown
            hasDarkMode: boolean
            isDarkModeForced: boolean
        }
        layout: LayoutNode | null
        notifications: NotificationNode[]
        icons: PageNode['icons']
    }
    errors: Record<string, string | string[]>
}

/**
 * The page component Inertia renders for every Filament page (`filament/page`). The page's form state
 * lives in a store in the browser, and is sent back to the page's own URL when a form is submitted.
 */
export default function FilamentPage({
    page,
    actions,
    table,
    missingView,
    isSimple = false,
}: {
    page: PageNode
    actions?: ActionsProp
    table?: (TableNode & { icons: PageNode['icons'] }) | null
    missingView?: string
    isSimple?: boolean
}) {
    const { props } = useInertiaPage<SharedProps>()
    const shared = props.filament
    const store = useMemo(
        () =>
            createFormStore({
                ...page.state,
                ...getTableFiltersState(table),
                mountedActions: actions?.mountedActions ?? [],
            }),
        [page.url],
    )

    // The keys of the table records selected for a bulk action.
    const [selectedTableRecords, setSelectedTableRecords] = useState<string[]>(
        [],
    )
    const [isSubmitting, setIsSubmitting] = useState(false)

    // The modals of the mounted actions. The browser owns the stack: closing a modal never asks the server.
    const [modals, setModals] = useState<ModalNode[]>(actions?.modals ?? [])

    // Edits made while a request is in flight are applied again on top of the state it returns.
    const pendingRequests = useRef(0)
    const editsDuringRequest = useRef(new Map<string, unknown>())

    useEffect(() => {
        store.replace({
            ...page.state,
            ...getTableFiltersState(table),
            mountedActions: store.get('mountedActions') ?? [],
        })

        for (const [statePath, value] of editsDuringRequest.current) {
            store.set(statePath, value)
        }

        editsDuringRequest.current.clear()
    }, [page.state])

    // The filters form shows the filters the table was loaded with.
    useEffect(() => {
        for (const [statePath, value] of Object.entries(
            getTableFiltersState(table),
        )) {
            store.set(statePath, value)
        }
    }, [table?.filters?.state])

    const applyActions = (nextActions: ActionsProp | undefined) => {
        store.set('mountedActions', nextActions?.mountedActions ?? [])
        setModals(nextActions?.modals ?? [])
    }

    // Runs after the page's state is replaced, so the stack the server sent wins.
    useEffect(() => applyActions(actions), [actions])

    const post = (
        endpoint: string,
        data: Record<string, unknown>,
        only?: string[],
    ) => {
        const { mountedActions, ...state } = store.getState()

        // Sent to the URL in the address bar, so query string state (such as a table's) applies.
        router.post(
            window.location.href,
            {
                ...data,
                _state: state,
                _mountedActions: mountedActions ?? [],
                _selectedTableRecords: selectedTableRecords,
            } as never,
            {
                headers: { [ENDPOINT_HEADER]: endpoint },
                only,
                preserveScroll: true,
                preserveState: true,
                onStart: () => {
                    pendingRequests.current++
                    setIsSubmitting(
                        endpoint === 'submit' || data._operation === 'call',
                    )
                },
                // A response whose `actions` prop equals the previous one may not update it, so a modal that opens
                // again after it was closed in the browser is applied from the response itself.
                onSuccess: (response) => {
                    applyActions(
                        (response.props as { actions?: ActionsProp }).actions,
                    )

                    // Records an action ran on, such as deleted ones, are no longer selected.
                    if (data._operation === 'call') {
                        setSelectedTableRecords([])
                    }
                },
                onFinish: () => {
                    pendingRequests.current--
                    setIsSubmitting(false)
                },
            },
        )
    }

    /**
     * Closes the modal at a nesting index and every modal above it, and the parents it cancels.
     */
    const unmountAction = (nestingIndex?: number) => {
        const stack = (store.get('mountedActions') ?? []) as MountedAction[]
        const index = nestingIndex ?? stack.length - 1

        if (index < 0) {
            return
        }

        const cancelParents = modals.find(
            (modal) => modal.nestingIndex === index,
        )?.cancelParentActionsOnClose

        let length = index

        if (cancelParents === true) {
            length = 0
        } else if (typeof cancelParents === 'string') {
            const parentIndex = stack.findIndex(
                (action) => action.name === cancelParents,
            )

            length = parentIndex >= 0 ? parentIndex : index
        }

        store.set('mountedActions', stack.slice(0, length))
        setModals((current) =>
            current.filter((modal) => modal.nestingIndex < length),
        )
    }

    const context: PageContextValue = {
        store,
        errors: props.errors ?? {},
        url: page.url,
        icons: {
            ...shared?.icons,
            ...page.icons,
            ...actions?.icons,
            ...table?.icons,
        },
        isSubmitting,
        submit: (handler: string) => post('submit', { _method_name: handler }),
        mountAction: (mount: MountedAction, opensModal: boolean) =>
            post(
                'action',
                { _operation: 'mount', _action: mount },
                opensModal ? MODAL_PROPS : undefined,
            ),
        callMountedAction: (args?: Record<string, unknown> | null) =>
            post('action', { _operation: 'call', _arguments: args ?? {} }),
        unmountAction,
        selectedTableRecords,
        setSelectedTableRecords,
        refreshSchema: (statePath: string, oldValue: unknown) =>
            post('schema', { _updated: statePath, _old: oldValue ?? null }),
        setState: (statePath: string, value: unknown) => {
            store.set(statePath, value)

            if (pendingRequests.current > 0) {
                editsDuringRequest.current.set(statePath, value)
            }
        },
    }

    useEffect(() => {
        document.title = page.title
    }, [page.title])

    const breadcrumbs = (page.breadcrumbs ?? []) as Breadcrumb[]
    const headerActions = (page.headerActions ?? []) as ComponentNode[]

    const content = missingView ? (
        <MissingView view={missingView} />
    ) : (
        <Schema schema={page.content} />
    )

    return (
        <PageContext.Provider value={context}>
            {isSimple ? (
                <SimpleLayout
                    brandName={shared?.panel.brandName as Text}
                    hasLogo={page.hasLogo ?? true}
                    heading={page.heading}
                    subheading={page.subheading}
                    maxWidthClass={page.maxWidthClass ?? null}
                >
                    {content}
                </SimpleLayout>
            ) : shared?.layout ? (
                <PanelLayout layout={shared.layout}>
                    <PageBody
                        page={page}
                        breadcrumbs={breadcrumbs}
                        headerActions={headerActions}
                    >
                        {content}
                    </PageBody>
                </PanelLayout>
            ) : (
                <div className="fi-layout">
                    <div
                        className="fi-main-ctn"
                        style={{ display: 'flex', opacity: 1 }}
                    >
                        <main
                            id="fi-main-content"
                            tabIndex={-1}
                            className="fi-main"
                        >
                            <PageBody
                                page={page}
                                breadcrumbs={breadcrumbs}
                                headerActions={headerActions}
                            >
                                {content}
                            </PageBody>
                        </main>
                    </div>
                </div>
            )}

            <Modals modals={modals} />

            <Notifications notifications={shared?.notifications ?? []} />
        </PageContext.Provider>
    )
}

/**
 * A simple page, such as the login page, in the simple layout.
 */
export function SimpleFilamentPage(props: Parameters<typeof FilamentPage>[0]) {
    return <FilamentPage {...props} isSimple />
}

/**
 * The page's header (breadcrumbs, heading, subheading, header actions) and content, with the markup
 * of the `filament-panels::pages.page` Blade view.
 */
function PageBody({
    page,
    breadcrumbs,
    headerActions,
    children,
}: {
    page: PageNode
    breadcrumbs: Breadcrumb[]
    headerActions: ComponentNode[]
    children: ReactNode
}) {
    return (
        <div className="fi-page">
            <div className="fi-page-header-main-ctn">
                {(isFilled(page.heading) ||
                    isFilled(page.subheading) ||
                    breadcrumbs.length > 0 ||
                    headerActions.length > 0) && (
                    <header
                        className={classNames('fi-header', {
                            'fi-header-has-breadcrumbs': breadcrumbs.length > 0,
                            'fi-header-has-subheading': isFilled(
                                page.subheading,
                            ),
                        })}
                    >
                        <div>
                            {breadcrumbs.length > 0 && (
                                <Breadcrumbs page={page} />
                            )}
                            {isFilled(page.heading) && (
                                <h1
                                    className="fi-header-heading"
                                    {...textProps(page.heading)}
                                />
                            )}
                            {isFilled(page.subheading) && (
                                <p
                                    className="fi-header-subheading"
                                    {...textProps(page.subheading)}
                                />
                            )}
                        </div>

                        {headerActions.length > 0 && (
                            <div className="fi-header-actions-ctn">
                                <div
                                    className={classNames(
                                        'fi-ac',
                                        page.headerActionsAlignment
                                            ? `fi-align-${page.headerActionsAlignment}`
                                            : null,
                                    )}
                                >
                                    {headerActions.map((action) => (
                                        <Action
                                            key={action.key ?? action.name}
                                            node={action}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </header>
                )}

                <div className="fi-page-main">
                    <div className="fi-page-content">{children}</div>
                </div>
            </div>
        </div>
    )
}

/**
 * The state of the table's filters form, at its state path in the page's store.
 */
function getTableFiltersState(
    table: TableNode | null | undefined,
): Record<string, unknown> {
    if (!table?.filters) {
        return {}
    }

    return { [table.filters.statePath]: table.filters.state ?? {} }
}

type Breadcrumb = { url: string | null; label: PageNode['heading'] }

/**
 * The page's breadcrumbs, with the same markup as the `filament::breadcrumbs` Blade component.
 */
function Breadcrumbs({ page }: { page: PageNode }) {
    const breadcrumbs = page.breadcrumbs as Breadcrumb[]

    return (
        <nav className="fi-breadcrumbs" aria-label={page.breadcrumbsLabel}>
            <ol className="fi-breadcrumbs-list">
                {breadcrumbs.map((breadcrumb, index) => {
                    const isLast = index === breadcrumbs.length - 1

                    return (
                        <li key={index} className="fi-breadcrumbs-item">
                            {index > 0 && (
                                <>
                                    <Icon
                                        icon={page.breadcrumbsSeparatorIcon}
                                        className="fi-breadcrumbs-item-separator fi-ltr"
                                    />
                                    <Icon
                                        icon={page.breadcrumbsSeparatorRtlIcon}
                                        className="fi-breadcrumbs-item-separator fi-rtl"
                                    />
                                </>
                            )}

                            {breadcrumb.url ? (
                                <Link
                                    href={breadcrumb.url}
                                    aria-current={isLast ? 'page' : undefined}
                                    className="fi-breadcrumbs-item-label"
                                    {...textProps(breadcrumb.label)}
                                />
                            ) : (
                                <span
                                    aria-current={isLast ? 'page' : undefined}
                                    className="fi-breadcrumbs-item-label"
                                    {...textProps(breadcrumb.label)}
                                />
                            )}
                        </li>
                    )
                })}
            </ol>
        </nav>
    )
}
