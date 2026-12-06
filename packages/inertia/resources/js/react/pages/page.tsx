import { Link, router, usePage as useInertiaPage } from '@inertiajs/react'
import {
    Menu,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuTrigger,
} from '@ui-sdk/react/menu'
import {
    useEffect,
    useMemo,
    useSyncExternalStore,
    type ReactNode,
} from 'react'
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
import {
    type ActionsProp as CoreActionsProp,
    createPageClient,
} from '../../core/page-client.ts'
import { PageContext, type PageContextValue } from '../context.tsx'
import {
    PanelLayout,
    SidebarGroup,
    SimpleLayout,
    type LayoutNode,
} from '../layout/panel-layout.tsx'
import { classNames, isFilled, textProps } from '../utilities.tsx'

export { ENDPOINT_HEADER, identifyAction } from '../../core/page-client.ts'
export type { MountedAction } from '../../core/page-client.ts'

type ActionsProp = CoreActionsProp<ModalNode>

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
 * lives in a store in the browser, and is sent back to the page's own URL when a form is submitted. The
 * request flow is the shared page client's (`core/page-client.ts`); this component renders its state.
 */
export default function FilamentPage({
    page,
    actions,
    table,
    missingView,
    isSimple = false,
    children,
}: {
    page: PageNode
    actions?: ActionsProp
    table?: (TableNode & { icons: PageNode['icons'] }) | null
    missingView?: string
    isSimple?: boolean
    /** The content of a custom page component (`Page` in `@filament/react`), in place of the content schema. */
    children?: ReactNode
}) {
    const { props } = useInertiaPage<SharedProps>()
    const shared = props.filament
    const client = useMemo(
        () =>
            createPageClient<ModalNode>({
                router,
                store: createFormStore({
                    ...page.state,
                    ...getTableFiltersState(table),
                    mountedActions: actions?.mountedActions ?? [],
                }),
                initialModals: actions?.modals ?? [],
            }),
        [page.url],
    )
    const { store } = client
    const clientState = useSyncExternalStore(
        client.subscribe,
        client.getSnapshot,
    )

    // Errors from the server's next response replace the ones a component method raised.
    useEffect(() => client.clearClientErrors(), [props.errors])

    useEffect(() => {
        client.applyPageState(page.state, getTableFiltersState(table))
    }, [page.state])

    // The filters form shows the filters the table was loaded with.
    useEffect(() => {
        for (const [statePath, value] of Object.entries(
            getTableFiltersState(table),
        )) {
            store.set(statePath, value)
        }
    }, [table?.filters?.state])

    // Applies the actions of a visit this page did not make itself, such as the first one.
    useEffect(() => client.applyActions(actions), [actions])

    const context: PageContextValue = {
        store,
        errors: { ...(props.errors ?? {}), ...clientState.clientErrors },
        url: page.url,
        icons: {
            ...shared?.icons,
            ...page.icons,
            ...actions?.icons,
            ...table?.icons,
        },
        isSubmitting: clientState.isSubmitting,
        submit: client.submit,
        mountAction: client.mountAction,
        callMountedAction: client.callMountedAction,
        unmountAction: client.unmountAction,
        reloadPage: client.reloadPage,
        callComponentMethod: client.callComponentMethod,
        selectedTableRecords: clientState.selectedTableRecords,
        setSelectedTableRecords: client.setSelectedTableRecords,
        refreshSchema: client.refreshSchema,
        setState: client.setState,
    }
    const modals = clientState.modals

    useEffect(() => {
        document.title = page.title
    }, [page.title])

    const breadcrumbs = (page.breadcrumbs ?? []) as Breadcrumb[]
    const headerActions = (page.headerActions ?? []) as ComponentNode[]

    const content = children !== undefined && children !== null ? (
        children
    ) : missingView ? (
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
