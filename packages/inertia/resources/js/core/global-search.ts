// The panel's global search (`filament-panels::livewire.global-search`) without a framework: the debounced,
// cancellable request to the page's `global-search` endpoint and its status messages, the panel's key bindings that
// focus the field, arrow key movement between the field and the results, and when a result link is visited in the
// page. The React and Vue components hold the state these report and render the markup.
import { matchesActionKeyBinding } from './actions.ts'
import { requestPageData } from './http.ts'
import type { Text } from './types.ts'

export type GlobalSearchNode = {
    label: string
    placeholder: string
    instructions: string
    resultsLabel: string
    loadingMessage: string
    failureMessage: string
    debounce: number
    keyBindings: string[]
    suffix: string | null
    icon: string | null
}

export type GlobalSearchResults = {
    query: string
    message: string
    categories: Array<{
        label: string
        results: Array<{
            title: Text
            url: string
            details: Array<{ label: string | null; value: string }>
        }>
    }>
}

export type GlobalSearchRequest = (
    term: string,
    signal: AbortSignal,
) => Promise<GlobalSearchResults>

const requestResults: GlobalSearchRequest = (term, signal) =>
    requestPageData<GlobalSearchResults>('global-search', {
        query: { _globalSearch: term },
        signal,
    })

/**
 * Searches as the term changes: an empty term clears the results at once; otherwise the request starts after the
 * panel's debounce, and a newer term cancels a waiting or running one. `onResults(null)` means "cleared";
 * `onStatus()` receives the message for the screen reader status (loading, the results' message, or the failure).
 */
export function createGlobalSearch({
    search,
    onResults,
    onStatus,
    request = requestResults,
}: {
    search: Pick<
        GlobalSearchNode,
        'debounce' | 'loadingMessage' | 'failureMessage'
    >
    onResults: (results: GlobalSearchResults | null) => void
    onStatus: (status: string) => void
    request?: GlobalSearchRequest
}): { setQuery: (query: string) => void; destroy: () => void } {
    let timeout: ReturnType<typeof setTimeout> | null = null
    let controller: AbortController | null = null

    const cancel = () => {
        if (timeout !== null) {
            clearTimeout(timeout)
            timeout = null
        }

        controller?.abort()
        controller = null
    }

    return {
        setQuery(query) {
            cancel()

            const term = query.trim()

            if (!term) {
                onResults(null)

                return
            }

            timeout = setTimeout(() => {
                timeout = null

                const current = new AbortController()
                controller = current
                onStatus(search.loadingMessage)

                request(term, current.signal)
                    .then((results) => {
                        if (current.signal.aborted) {
                            return
                        }

                        onResults(results)
                        onStatus(results.message)
                    })
                    .catch((error: unknown) => {
                        if (
                            (error as Error)?.name !== 'AbortError' &&
                            !current.signal.aborted
                        ) {
                            onStatus(search.failureMessage)
                        }
                    })
            }, search.debounce)
        },
        destroy: cancel,
    }
}

/**
 * Focuses the field when one of the panel's global search key bindings is pressed. Returns the function that stops
 * listening.
 */
export function listenToGlobalSearchKeyBindings(
    keyBindings: string[],
    focus: () => void,
): () => void {
    const listener = (event: KeyboardEvent) => {
        if (
            keyBindings.some((binding) =>
                matchesActionKeyBinding(event, binding),
            )
        ) {
            event.preventDefault()
            focus()
        }
    }

    document.addEventListener('keydown', listener)

    return () => document.removeEventListener('keydown', listener)
}

/**
 * Where an arrow key moves focus from the field or a result: the next or previous result link, back to the field
 * (`'input'`) from the first result, or nowhere (`null`) for another key or without results.
 */
export function globalSearchArrowTarget<T>(
    key: string,
    links: T[],
    active: unknown,
): T | 'input' | null {
    if ((key !== 'ArrowDown' && key !== 'ArrowUp') || links.length === 0) {
        return null
    }

    const index = links.indexOf(active as T)

    if (key === 'ArrowDown') {
        return (
            links[index < 0 ? 0 : Math.min(index + 1, links.length - 1)] ?? null
        )
    }

    return index <= 0 ? 'input' : (links[index - 1] ?? null)
}

/**
 * Whether a click on a result link becomes an Inertia visit: not with a modifier key (a new tab or window), and not
 * for another origin.
 */
export function visitsResultInPage(
    event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean },
    url: string,
    currentHref: string,
): boolean {
    return (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        new URL(url, currentHref).origin === new URL(currentHref).origin
    )
}
