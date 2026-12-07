import type { ActionNode } from '../../core/actions.ts'
import type { DatabaseNotificationsNode } from '../../core/database-notifications.ts'
import type { GlobalSearchNode } from '../../core/global-search.ts'
import type { NavigationGroup, Theme } from '../../core/layout.ts'
import type { Text } from '../../core/types.ts'

/** A user menu item: a serialised action in the dropdown item view. */
export type UserMenuItem = ActionNode & { isBeforeThemeSwitcher: boolean }

export type ThemeSwitcherNode = {
    label: string
    defaultTheme: Theme
    themes: Array<{ theme: Theme; label: string; icon: string | null }>
}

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
        themeSwitcher: ThemeSwitcherNode | null
    } | null
    icons: Record<
        'sidebarOpen' | 'sidebarClose' | 'groupCollapse',
        string | null
    >
    globalSearch: (GlobalSearchNode & { position: 'topbar' | 'sidebar' }) | null
    databaseNotifications: DatabaseNotificationsNode | null
}
