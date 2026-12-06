import type { Text } from './types.ts'

/** The layout of a signed-in user's panel, as `LayoutSerializer` sends it (`filament.layout`). */
export type NavigationItem = {
    label: Text
    url: string | null
    icon: string | null
    isActive: boolean
    shouldOpenUrlInNewTab: boolean
    badge: string | null
    badgeClass: string | null
}

export type NavigationGroup = {
    key: string
    label: Text
    icon: string | null
    isActive: boolean
    isCollapsible: boolean
    isCollapsed: boolean
    items: NavigationItem[]
}

export type Theme = 'light' | 'dark' | 'system'

export const THEME_STORAGE_KEY = 'filament:theme:mode'

export const DESKTOP_QUERY = '(min-width: 1024px)'

export function isDesktop(): boolean {
    return window.matchMedia(DESKTOP_QUERY).matches
}

/**
 * Applies a theme as the panel's root view does on load: `dark` on `<html>` for the dark theme, or for the system
 * theme when the system prefers dark.
 */
export function applyTheme(theme: Theme): void {
    const isDark =
        theme === 'dark' ||
        (theme === 'system' &&
            window.matchMedia('(prefers-color-scheme: dark)').matches)

    document.documentElement.classList.toggle('dark', isDark)
}

/** The theme the user chose last (stored as Blade stores it), or the panel's default. */
export function getStoredTheme(defaultTheme: Theme): Theme {
    return (localStorage.getItem(THEME_STORAGE_KEY) as Theme | null) ?? defaultTheme
}

export function storeTheme(theme: Theme): void {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    applyTheme(theme)
}

/** Whether a sidebar group starts collapsed: collapsible, collapsed by default, and not holding the current page. */
export function isGroupInitiallyCollapsed(group: NavigationGroup): boolean {
    return group.isCollapsible && group.isCollapsed && !group.isActive
}
