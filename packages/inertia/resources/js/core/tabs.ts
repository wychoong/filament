/**
 * Which tab a `Tabs` component starts on, as the Alpine component decides: the one named in the query string
 * (`persistTabInQueryString()`), else the one stored in the browser (`persistTab()`), else `activeTab()`.
 */
export function initialTabKey(
    props: Record<string, any>,
    keys: string[],
): string | null {
    const queryStringKey = props.tabQueryStringKey as string | null

    if (queryStringKey) {
        const fromQueryString = new URLSearchParams(window.location.search).get(
            queryStringKey,
        )

        if (fromQueryString !== null && keys.includes(fromQueryString)) {
            return fromQueryString
        }
    }

    const storageKey = tabStorageKey(props)

    if (props.isTabPersisted && storageKey) {
        const stored = window.localStorage.getItem(storageKey)

        if (stored !== null) {
            try {
                const parsed = JSON.parse(stored)

                if (keys.includes(parsed)) {
                    return parsed
                }
            } catch {
                // A value stored by something else is ignored.
            }
        }
    }

    return keys[(props.activeTab ?? 1) - 1] ?? keys[0] ?? null
}

function tabStorageKey(props: Record<string, any>): string | null {
    return props.id ? `filament:tabs:active:${props.id}` : null
}

/**
 * Remembers a selected tab as the Alpine component does: in the browser's storage, and in the query string, replaced
 * in place without a visit.
 */
export function persistTab(props: Record<string, any>, key: string): void {
    const storageKey = tabStorageKey(props)

    if (props.isTabPersisted && storageKey) {
        window.localStorage.setItem(storageKey, JSON.stringify(key))
    }

    if (props.tabQueryStringKey) {
        const url = new URL(window.location.href)
        url.searchParams.set(props.tabQueryStringKey, key)
        window.history.replaceState(
            window.history.state,
            document.title,
            url.toString(),
        )
    }
}
