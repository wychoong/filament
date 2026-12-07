import { Link, router } from '@inertiajs/react'
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { useEffect, useState, type ReactNode } from 'react'
import type { ComponentNode, Text } from '../../core/types.ts'
import {
    DESKTOP_QUERY,
    getStoredTheme,
    isDesktop,
    isGroupInitiallyCollapsed,
    type NavigationGroup,
    type NavigationItem,
    storeTheme,
    type Theme,
} from '../../core/layout.ts'
import { Action, type ActionNode } from '../components/actions/action.tsx'
import type { DatabaseNotificationsNode } from '../../core/database-notifications.ts'
import type { GlobalSearchNode } from '../../core/global-search.ts'
import { DatabaseNotifications } from '../components/panel/database-notifications.tsx'
import { GlobalSearch } from '../components/panel/global-search.tsx'
import { Icon } from '../components/icon.tsx'
import { classNames, isFilled, plainText, textProps } from '../utilities.tsx'

/** A user menu item: a serialised action in the dropdown item view. */
type UserMenuItem = ActionNode & { isBeforeThemeSwitcher: boolean }

export type LayoutNode = {
    homeUrl: string
    brandName: Text
    hasNavigation: boolean
    hasTopbar: boolean
    maxContentWidthClass: string | null
    navigation: NavigationGroup[]
    navigationLabel: string
    topbarLabel: string
    skipToContentLabel: string
    sidebarExpandLabel: string
    sidebarCollapseLabel: string
    user: { name: string; avatarUrl: string; avatarAlt: string }
    userMenu: {
        position: 'topbar' | 'sidebar'
        label: string
        triggerLabel: string
        icons: { toggle: string | null }
        itemsBeforeThemeSwitcher: UserMenuItem[]
        itemsAfterThemeSwitcher: UserMenuItem[]
        themeSwitcher: {
            label: string
            defaultTheme: Theme
            themes: Array<{ theme: Theme; label: string; icon: string | null }>
        } | null
    } | null
    icons: Record<
        'sidebarOpen' | 'sidebarClose' | 'groupCollapse',
        string | null
    >
    globalSearch: (GlobalSearchNode & { position: 'topbar' | 'sidebar' }) | null
    databaseNotifications: DatabaseNotificationsNode | null
}

/**
 * Adds classes to `<body>` while the layout is mounted, as the Blade layout renders them on it.
 */
function useBodyClasses(classes: Record<string, boolean>): void {
    const names = Object.entries(classes)
        .filter(([, isActive]) => isActive)
        .map(([name]) => name)

    useEffect(() => {
        document.body.classList.add(...names)

        return () => document.body.classList.remove(...names)
    }, [names.join(' ')])
}

export { applyTheme } from '../../core/layout.ts'

/**
 * The panel's layout, with the markup of the `filament-panels::components.layout.index` Blade layout:
 * the topbar with the user menu, the sidebar with the navigation, and the main content.
 */
export function PanelLayout({
    layout,
    children,
}: {
    layout: LayoutNode
    children: ReactNode
}) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(isDesktop)

    useBodyClasses({
        'fi-body-has-navigation': layout.hasNavigation,
        'fi-body-has-topbar': layout.hasTopbar,
    })

    // The sidebar closes on mobile after a visit, and follows the screen size across the breakpoint.
    useEffect(() => {
        const query = window.matchMedia(DESKTOP_QUERY)
        const onChange = () => setIsSidebarOpen(query.matches)

        query.addEventListener('change', onChange)

        const removeListener = router.on('navigate', () => {
            if (!query.matches) {
                setIsSidebarOpen(false)
            }
        })

        return () => {
            query.removeEventListener('change', onChange)
            removeListener()
        }
    }, [])

    return (
        <>
            <a href="#fi-main-content" className="fi-skip-link fi-sr-only">
                {layout.skipToContentLabel}
            </a>

            {layout.hasTopbar && (
                <Topbar
                    layout={layout}
                    isSidebarOpen={isSidebarOpen}
                    setIsSidebarOpen={setIsSidebarOpen}
                />
            )}

            <div className="fi-layout">
                {layout.hasNavigation && (
                    <>
                        {isSidebarOpen && (
                            <div
                                className="fi-sidebar-close-overlay"
                                onClick={() => setIsSidebarOpen(false)}
                            />
                        )}

                        <Sidebar layout={layout} isOpen={isSidebarOpen} />
                    </>
                )}

                <div
                    className={classNames('fi-main-ctn', {
                        'fi-main-ctn-sidebar-open': isSidebarOpen,
                    })}
                    style={{ display: 'flex', opacity: 1 }}
                >
                    <main
                        id="fi-main-content"
                        tabIndex={-1}
                        className={classNames(
                            'fi-main',
                            layout.maxContentWidthClass,
                        )}
                    >
                        {children}
                    </main>
                </div>
            </div>
        </>
    )
}

function Logo({ layout }: { layout: LayoutNode }) {
    return (
        <Link href={layout.homeUrl}>
            <div className="fi-logo" {...textProps(layout.brandName)} />
        </Link>
    )
}

function Topbar({
    layout,
    isSidebarOpen,
    setIsSidebarOpen,
}: {
    layout: LayoutNode
    isSidebarOpen: boolean
    setIsSidebarOpen: (isOpen: boolean) => void
}) {
    return (
        <div className="fi-topbar-ctn">
            <nav aria-label={layout.topbarLabel} className="fi-topbar">
                {layout.hasNavigation &&
                    (isSidebarOpen ? (
                        <button
                            type="button"
                            className="fi-icon-btn fi-size-md fi-topbar-close-sidebar-btn"
                            title={layout.sidebarCollapseLabel}
                            aria-label={layout.sidebarCollapseLabel}
                            aria-controls="fi-main-sidebar"
                            aria-expanded="true"
                            onClick={() => setIsSidebarOpen(false)}
                        >
                            <Icon icon={layout.icons.sidebarClose} size="lg" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="fi-icon-btn fi-size-md fi-topbar-open-sidebar-btn"
                            title={layout.sidebarExpandLabel}
                            aria-label={layout.sidebarExpandLabel}
                            aria-controls="fi-main-sidebar"
                            aria-expanded="false"
                            onClick={() => setIsSidebarOpen(true)}
                        >
                            <Icon icon={layout.icons.sidebarOpen} size="lg" />
                        </button>
                    ))}

                <div className="fi-topbar-start">
                    <Logo layout={layout} />
                </div>

                <div className="fi-topbar-end">
                    {layout.globalSearch?.position === 'topbar' && (
                        <GlobalSearch search={layout.globalSearch} />
                    )}

                    {layout.databaseNotifications?.position === 'topbar' && (
                        <DatabaseNotifications
                            notifications={layout.databaseNotifications}
                        />
                    )}

                    {layout.userMenu?.position === 'topbar' && (
                        <UserMenu layout={layout} menu={layout.userMenu} />
                    )}
                </div>
            </nav>
        </div>
    )
}

function Sidebar({ layout, isOpen }: { layout: LayoutNode; isOpen: boolean }) {
    return (
        <div
            id="fi-main-sidebar"
            className={classNames('fi-sidebar', 'fi-main-sidebar', {
                'fi-sidebar-open': isOpen,
            })}
        >
            <div className="fi-sidebar-header-ctn">
                <header className="fi-sidebar-header">
                    <div className="fi-sidebar-header-logo-ctn">
                        <Logo layout={layout} />
                    </div>
                </header>

                {layout.globalSearch?.position === 'sidebar' && (
                    <GlobalSearch search={layout.globalSearch} />
                )}
            </div>

            <nav aria-label={layout.navigationLabel} className="fi-sidebar-nav">
                <ul className="fi-sidebar-nav-groups">
                    {layout.navigation.map((group) => (
                        <SidebarGroup
                            key={group.key}
                            group={group}
                            collapseIcon={layout.icons.groupCollapse}
                        />
                    ))}
                </ul>
            </nav>

            <SidebarFooter layout={layout} />
        </div>
    )
}

/**
 * The database notifications and the user menu when they are in the sidebar (the default for a panel without a top
 * bar), below the navigation, as the Blade sidebar renders them.
 */
function SidebarFooter({ layout }: { layout: LayoutNode }) {
    const notifications =
        layout.databaseNotifications?.position === 'sidebar'
            ? layout.databaseNotifications
            : null
    const userMenu =
        layout.userMenu?.position === 'sidebar' ? layout.userMenu : null

    if (!notifications && !userMenu) {
        return null
    }

    return (
        <div className="fi-sidebar-footer">
            {notifications && (
                <DatabaseNotifications notifications={notifications} />
            )}

            {userMenu && <UserMenu layout={layout} menu={userMenu} />}
        </div>
    )
}

export function SidebarGroup({
    group,
    collapseIcon,
}: {
    group: NavigationGroup
    collapseIcon: string | null
}) {
    const [isCollapsed, setIsCollapsed] = useState(() =>
        isGroupInitiallyCollapsed(group),
    )
    const itemsId = `fi-sidebar-group-items-${group.key}`
    const hasLabel = isFilled(group.label)

    return (
        <li
            className={classNames('fi-sidebar-group', {
                'fi-active': group.isActive,
                'fi-collapsible': group.isCollapsible,
                'fi-collapsed': isCollapsed,
            })}
        >
            {hasLabel && (
                <div className="fi-sidebar-group-btn">
                    {group.icon && (
                        <Icon
                            icon={group.icon}
                            size="lg"
                            className="fi-sidebar-group-icon"
                        />
                    )}

                    <span
                        className="fi-sidebar-group-label"
                        {...textProps(group.label)}
                    />

                    {group.isCollapsible && (
                        <button
                            type="button"
                            className="fi-icon-btn fi-size-md fi-sidebar-group-collapse-btn"
                            title={plainText(group.label)}
                            aria-label={plainText(group.label)}
                            aria-controls={itemsId}
                            aria-expanded={!isCollapsed}
                            onClick={() => setIsCollapsed(!isCollapsed)}
                        >
                            <Icon icon={collapseIcon} />
                        </button>
                    )}
                </div>
            )}

            {!isCollapsed && (
                <ul id={itemsId} className="fi-sidebar-group-items">
                    {group.items.map((item, index) => (
                        <SidebarItem key={item.url ?? index} item={item} />
                    ))}
                </ul>
            )}
        </li>
    )
}

function SidebarItem({ item }: { item: NavigationItem }) {
    const content = (
        <>
            {item.icon && (
                <Icon
                    icon={item.icon}
                    size="lg"
                    className="fi-sidebar-item-icon"
                />
            )}
            <span
                className="fi-sidebar-item-label"
                {...textProps(item.label)}
            />
            {item.badge !== null && item.badge !== '' && (
                <span className="fi-sidebar-item-badge-ctn">
                    <span className={item.badgeClass ?? 'fi-badge'}>
                        {item.badge}
                    </span>
                </span>
            )}
        </>
    )

    return (
        <li
            className={classNames('fi-sidebar-item', {
                'fi-active': item.isActive,
                'fi-sidebar-item-has-url': Boolean(item.url),
            })}
        >
            {item.url && !item.shouldOpenUrlInNewTab ? (
                <Link
                    href={item.url}
                    aria-current={item.isActive ? 'page' : undefined}
                    className="fi-sidebar-item-btn"
                >
                    {content}
                </Link>
            ) : (
                <a
                    href={item.url ?? undefined}
                    target={item.shouldOpenUrlInNewTab ? '_blank' : undefined}
                    rel={
                        item.shouldOpenUrlInNewTab
                            ? 'noopener noreferrer'
                            : undefined
                    }
                    aria-current={item.isActive ? 'page' : undefined}
                    className="fi-sidebar-item-btn"
                >
                    {content}
                </a>
            )}
        </li>
    )
}

function UserMenu({
    layout,
    menu,
}: {
    layout: LayoutNode
    menu: NonNullable<LayoutNode['userMenu']>
}) {
    const [isOpen, setIsOpen] = useState(false)
    // In the sidebar the trigger shows the user's name, and the menu opens above it.
    const isInSidebar = menu.position === 'sidebar'

    const renderItems = (items: UserMenuItem[]) =>
        items.length > 0 && (
            <div className="fi-dropdown-list">
                {items.map((item) => (
                    <Action
                        key={item.key}
                        node={item as unknown as ComponentNode}
                        onClicked={() => setIsOpen(false)}
                    />
                ))}
            </div>
        )

    return (
        <div className="fi-dropdown fi-user-menu">
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <div className="fi-dropdown-trigger">
                    <PopoverTrigger
                        type="button"
                        aria-label={isInSidebar ? menu.triggerLabel : menu.label}
                        className="fi-user-menu-trigger"
                    >
                        <img
                            src={layout.user.avatarUrl}
                            alt={layout.user.avatarAlt}
                            loading="lazy"
                            className="fi-avatar fi-circular fi-size-md fi-user-avatar"
                        />

                        {isInSidebar && (
                            <>
                                <span className="fi-user-menu-trigger-text">
                                    {layout.user.name}
                                </span>

                                <Icon icon={menu.icons.toggle} />
                            </>
                        )}
                    </PopoverTrigger>
                </div>

                <PopoverContent
                    side={isInSidebar ? 'top' : 'bottom'}
                    align="end"
                    sideOffset={8}
                    role="menu"
                    className="fi-dropdown-panel"
                    // In the sidebar the menu is as wide as its trigger, as in the Blade sidebar, where the panel is
                    // laid out inside the footer; this one is positioned against the viewport.
                    style={
                        isInSidebar
                            ? { width: 'max(14rem, var(--anchor-width))' }
                            : undefined
                    }
                >
                    {renderItems(menu.itemsBeforeThemeSwitcher)}

                    {menu.themeSwitcher && (
                        <div className="fi-dropdown-list">
                            <ThemeSwitcher
                                switcher={menu.themeSwitcher}
                                onChange={() => setIsOpen(false)}
                            />
                        </div>
                    )}

                    {renderItems(menu.itemsAfterThemeSwitcher)}
                </PopoverContent>
            </Popover>
        </div>
    )
}

function ThemeSwitcher({
    switcher,
    onChange,
}: {
    switcher: NonNullable<NonNullable<LayoutNode['userMenu']>['themeSwitcher']>
    onChange: () => void
}) {
    const [theme, setTheme] = useState<Theme>(() =>
        getStoredTheme(switcher.defaultTheme),
    )

    const choose = (nextTheme: Theme) => {
        storeTheme(nextTheme)
        setTheme(nextTheme)
        onChange()
    }

    return (
        <div
            role="group"
            aria-label={switcher.label}
            className="fi-theme-switcher"
        >
            {switcher.themes.map((option) => (
                <button
                    key={option.theme}
                    type="button"
                    role="menuitemradio"
                    aria-label={option.label}
                    title={option.label}
                    aria-checked={theme === option.theme}
                    className={classNames('fi-theme-switcher-btn', {
                        'fi-active': theme === option.theme,
                    })}
                    onClick={() => choose(option.theme)}
                >
                    <Icon icon={option.icon} />
                </button>
            ))}
        </div>
    )
}

/**
 * The layout of a simple page, such as the login page, with the markup of the
 * `filament-panels::components.layout.simple` Blade layout.
 */
export function SimpleLayout({
    brandName,
    hasLogo,
    heading,
    subheading,
    maxWidthClass,
    children,
}: {
    brandName: Text
    hasLogo: boolean
    heading: Text
    subheading: Text
    maxWidthClass: string | null
    children: ReactNode
}) {
    return (
        <div className="fi-simple-layout">
            <div className="fi-simple-main-ctn">
                <main
                    id="fi-main-content"
                    className={classNames('fi-simple-main', maxWidthClass)}
                >
                    <div className="fi-simple-page">
                        <div className="fi-simple-page-content">
                            <header className="fi-simple-header">
                                {hasLogo && (
                                    <div
                                        className="fi-logo"
                                        {...textProps(brandName)}
                                    />
                                )}
                                {isFilled(heading) && (
                                    <h1
                                        className="fi-simple-header-heading"
                                        {...textProps(heading)}
                                    />
                                )}
                                {isFilled(subheading) && (
                                    <p
                                        className="fi-simple-header-subheading"
                                        {...textProps(subheading)}
                                    />
                                )}
                            </header>
                            {children}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    )
}
