import { Link, router, usePage as useInertiaPage } from '@inertiajs/react'
import {
    Menu,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuTrigger,
} from '@ui-sdk/react/menu'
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
import { callComponentMethodRequest } from '../../core/http.ts'
import { PageContext, type PageContextValue } from '../context.tsx'
import {
    PanelLayout,
    SidebarGroup,
    SimpleLayout,
    type LayoutNode,
} from '../layout/panel-layout.tsx'
import { classNames, isFilled, textProps } from '../utilities.tsx'

export const ENDPOINT_HEADER = 'X-Filament-Endpoint'

/** The props a request that opens a modal asks for, as an Inertia partial reload. */
const MODAL_PROPS = ['actions', 'filament', 'errors']

/** An open action, as the server sends it and as the browser names it in requests. */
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
    defaultActionParameters?: string[]
    shouldRun?: boolean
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
    const [clientErrors, setClientErrors] = useState<Record<string, string>>(
        {},
    )

    // Errors from the server's next response replace the ones a component method raised.
    useEffect(() => setClientErrors({}), [props.errors])

    // The modals of the open actions. Closing a modal never asks the server.
    const [modals, setModals] = useState<ModalNode[]>(actions?.modals ?? [])

    // Edits made while a request is in flight are applied again on top of the state it returns. They are
    // kept until the next request starts, as a response can be applied more than once.
    const pendingRequests = useRef(0)
    const editsDuringRequest = useRef(new Map<string, unknown>())

    const replayEdits = (prefix?: string) => {
        for (const [statePath, value] of editsDuringRequest.current) {
            if (!prefix || statePath.startsWith(prefix)) {
                store.set(statePath, value)
            }
        }
    }

    // The form state to keep through a visit that reloads the page's content without submitting it (`reloadPage()`).
    const stateToKeep = useRef<Record<string, unknown> | null>(null)

    useEffect(() => {
        store.replace({
            ...page.state,
            ...getTableFiltersState(table),
            ...(stateToKeep.current ?? {}),
            mountedActions: store.get('mountedActions') ?? [],
        })

        stateToKeep.current = null

        replayEdits()
    }, [page.state])

    // The filters form shows the filters the table was loaded with.
    useEffect(() => {
        for (const [statePath, value] of Object.entries(
            getTableFiltersState(table),
        )) {
            store.set(statePath, value)
        }
    }, [table?.filters?.state])

    /**
     * The URL without the parameters that open an action from the URL (`?action=…`), once the modals
     * they opened are closed, so reloading the page does not open them again.
     */
    const forgetDefaultActionParameters = (parameters: string[]) => {
        const url = new URL(window.location.href)
        const names = [...url.searchParams.keys()]
        const isDefaultActionParameter = (name: string) =>
            parameters.some(
                (parameter) =>
                    name === parameter || name.startsWith(`${parameter}[`),
            )

        if (!names.some(isDefaultActionParameter)) {
            return
        }

        for (const name of names.filter(isDefaultActionParameter)) {
            url.searchParams.delete(name)
        }

        router.replace({
            url: url.toString(),
            preserveState: true,
            preserveScroll: true,
        })
    }

    const applyActions = (nextActions: ActionsProp | undefined) => {
        const mountedActions = nextActions?.mountedActions ?? []

        store.set('mountedActions', mountedActions)
        setModals(nextActions?.modals ?? [])
        replayEdits('mountedActions.')

        if (mountedActions.length === 0) {
            forgetDefaultActionParameters(
                nextActions?.defaultActionParameters ?? [],
            )
        }
    }

    // Applies the actions of a visit this page did not make itself, such as the first one.
    useEffect(() => applyActions(actions), [actions])

    const getMountedActions = () =>
        (store.get('mountedActions') ?? []) as MountedAction[]

    const getPageState = () => {
        const { mountedActions: _mountedActions, ...state } = store.getState()

        return state
    }

    const visitCallbacks = (isWrite: boolean) => ({
        onStart: () => {
            pendingRequests.current++
            editsDuringRequest.current.clear()
            setIsSubmitting(isWrite)
        },
        onFinish: () => {
            pendingRequests.current--
            setIsSubmitting(false)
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
                _selectedTableRecords: selectedTableRecords,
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
                        (response.props as { actions?: ActionsProp }).actions,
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
            () => setSelectedTableRecords([]),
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
            query._selectedTableRecords = JSON.stringify(selectedTableRecords)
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
                    response.props as { actions?: ActionsProp }
                ).actions

                applyActions(nextActions)

                if (nextActions?.shouldRun) {
                    runAction(action, parents)
                }
            },
        })
    }

    /**
     * Closes the modal at a nesting index and every modal above it, and the parents it cancels.
     */
    const unmountAction = (nestingIndex?: number) => {
        const stack = getMountedActions()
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

        if (length === 0) {
            forgetDefaultActionParameters(
                actions?.defaultActionParameters ?? [],
            )
        }
    }

    const context: PageContextValue = {
        store,
        errors: { ...(props.errors ?? {}), ...clientErrors },
        url: page.url,
        icons: {
            ...shared?.icons,
            ...page.icons,
            ...actions?.icons,
            ...table?.icons,
        },
        isSubmitting,
        submit: (handler: string) => post('submit', { _method_name: handler }),
        mountAction: (
            mount: MountedAction,
            opensModal: boolean,
            nestingIndex: number | null = null,
        ) => {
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
        callMountedAction: (args?: Record<string, unknown> | null) => {
            const stack = getMountedActions()
            const action = stack[stack.length - 1]

            if (action) {
                runAction(action, stack.slice(0, -1), args)
            }
        },
        unmountAction,
        reloadPage: (url: string, onFinish?: () => void) => {
            stateToKeep.current = getPageState()
            let isSuccessful = false

            router.get(
                url,
                {},
                {
                    only: ['page', 'widgets', 'filament', 'errors'],
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                    onSuccess: () => {
                        isSuccessful = true
                    },
                    onFinish: () => {
                        // The kept state is applied with the new page state; a visit that failed must not apply it later.
                        if (!isSuccessful) {
                            stateToKeep.current = null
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
                setClientErrors(
                    response.errors
                        ? Object.fromEntries(
                              Object.entries(response.errors).map(
                                  ([path, messages]) => [path, messages[0]],
                              ),
                          )
                        : {},
                )

                return response
            })
        },
        selectedTableRecords,
        setSelectedTableRecords,
        refreshSchema: (statePath: string, oldValue: unknown) => {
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
        setState: (statePath: string, value: unknown) => {
            store.set(statePath, value)

            if (pendingRequests.current > 0) {
                editsDuringRequest.current.set(statePath, value)
            } else {
                editsDuringRequest.current.delete(statePath)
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
    const subNavigation = page.subNavigation as {
        position: string
        groups: Parameters<typeof SidebarGroup>[0]['group'][]
        mobileButtonClass: string
        mobileButtonIcon: string | null
    } | null
    const subNavigationItems = (subNavigation?.groups ?? []).flatMap(
        (group) => group.items,
    )
    const activeSubNavigationItem = subNavigationItems.find(
        (item) => item.isActive,
    )

    // The sidebar at the start or the end, or tabs at the top, as the Blade page renders the sub-navigation.
    const subNavigationSidebar = subNavigation ? (
        subNavigation.position === 'top' ? (
            <nav className="fi-tabs fi-page-sub-navigation-tabs">
                {subNavigationItems.map((item, index) => (
                    <Link
                        key={index}
                        href={item.url ?? '#'}
                        aria-current={item.isActive ? 'page' : undefined}
                        className={classNames('fi-tabs-item', {
                            'fi-active': item.isActive,
                        })}
                    >
                        <Icon icon={item.icon} />
                        <span
                            className="fi-tabs-item-label"
                            {...textProps(item.label)}
                        />
                    </Link>
                ))}
            </nav>
        ) : (
            <div className="fi-page-sub-navigation-sidebar-ctn">
                <ul className="fi-page-sub-navigation-sidebar">
                    {subNavigation.groups.map((group) => (
                        <SidebarGroup
                            key={group.key}
                            group={group}
                            collapseIcon={null}
                        />
                    ))}
                </ul>
            </div>
        )
    ) : null

    // The mobile menu: a dropdown of the same items, shown on small screens by the theme's CSS.
    const subNavigationMobileMenu = subNavigation ? (
        <div className="fi-dropdown fi-page-sub-navigation-dropdown">
            <Menu>
                <div className="fi-dropdown-trigger">
                    <MenuTrigger
                        type="button"
                        className={subNavigation.mobileButtonClass}
                    >
                        <span {...textProps(activeSubNavigationItem?.label)} />
                        <Icon icon={subNavigation.mobileButtonIcon} />
                    </MenuTrigger>
                </div>
                <MenuContent
                    side="bottom"
                    align="start"
                    sideOffset={8}
                    className="fi-dropdown-panel fi-width-xs"
                >
                    <MenuGroup className="fi-dropdown-list">
                        {subNavigationItems.map((item, index) => (
                            <MenuItem
                                key={index}
                                className={classNames('fi-dropdown-list-item', {
                                    'fi-active': item.isActive,
                                })}
                                onSelect={() =>
                                    item.url && router.visit(item.url)
                                }
                            >
                                <Icon icon={item.icon} />
                                <span
                                    className="fi-dropdown-list-item-label"
                                    {...textProps(item.label)}
                                />
                            </MenuItem>
                        ))}
                    </MenuGroup>
                </MenuContent>
            </Menu>
        </div>
    ) : null

    return (
        <div
            className={classNames('fi-page', {
                'fi-page-has-sub-navigation': Boolean(subNavigation),
                [`fi-page-has-sub-navigation-${subNavigation?.position}`]:
                    Boolean(subNavigation),
            })}
        >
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

                {subNavigationMobileMenu}

                <div className="fi-page-main">
                    {subNavigation?.position !== 'end' && subNavigationSidebar}
                    <div className="fi-page-content">
                        {page.headerWidgets && (
                            <div className="fi-page-header-widgets">
                                <Schema schema={page.headerWidgets} />
                            </div>
                        )}
                        {children}
                        {page.footerWidgets && (
                            <div className="fi-page-footer-widgets">
                                <Schema schema={page.footerWidgets} />
                            </div>
                        )}
                    </div>
                    {subNavigation?.position === 'end' && subNavigationSidebar}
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
