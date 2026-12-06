/**
 * A JSON request to the current page's URL for one of Filament's data endpoints (global search, database
 * notifications), chosen with `X-Filament-Endpoint`, as the page's other requests are. These answer with data, not
 * an Inertia page, so they are plain `fetch()` calls with Laravel's CSRF cookie.
 */
export async function requestPageData<T>(
    endpoint: string,
    {
        method = 'GET',
        query = {},
        body,
        signal,
        url: endpointUrl,
    }: {
        method?: 'GET' | 'POST'
        query?: Record<string, string>
        body?: Record<string, unknown>
        signal?: AbortSignal
        /** A route of the endpoint's own (such as a resource's reorder route), instead of the page's URL. */
        url?: string | null
    } = {},
): Promise<T> {
    const url = new URL(endpointUrl ?? window.location.href, window.location.href)

    for (const [key, value] of Object.entries(query)) {
        url.searchParams.set(key, value)
    }

    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Filament-Endpoint': endpoint,
        'X-Requested-With': 'XMLHttpRequest',
    }

    const xsrfToken = readCookie('XSRF-TOKEN')

    if (xsrfToken) {
        headers['X-XSRF-TOKEN'] = xsrfToken
    }

    if (body) {
        headers['Content-Type'] = 'application/json'
    }

    const response = await fetch(url.toString(), {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'same-origin',
        signal,
    })

    if (!response.ok) {
        throw new Error(
            `Filament's [${endpoint}] endpoint answered ${response.status}.`,
        )
    }

    return (await response.json()) as T
}

/**
 * The answer of the page's `component` endpoint, which calls a method a schema component exposes to the front
 * end (`#[Exposed]` in PHP): its result, or the validation errors it raised (`422`).
 */
export type DispatchedEvent = {
    name: string
    parameters: Record<string, unknown>
}

export type ComponentMethodResponse<T = unknown> =
    | { result: T; errors?: undefined; events?: DispatchedEvent[] }
    | {
          result?: undefined
          errors: Record<string, string[]>
          events?: undefined
      }

export async function callComponentMethodRequest<T>(
    body: Record<string, unknown>,
    signal?: AbortSignal,
): Promise<ComponentMethodResponse<T>> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Filament-Endpoint': 'component',
        'X-Requested-With': 'XMLHttpRequest',
    }

    const xsrfToken = readCookie('XSRF-TOKEN')

    if (xsrfToken) {
        headers['X-XSRF-TOKEN'] = xsrfToken
    }

    const response = await fetch(window.location.href, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        credentials: 'same-origin',
        signal,
    })

    if (response.status === 422) {
        return (await response.json()) as ComponentMethodResponse<T>
    }

    if (!response.ok) {
        throw new Error(
            `Filament's [component] endpoint answered ${response.status}.`,
        )
    }

    return (await response.json()) as ComponentMethodResponse<T>
}

export function readCookie(name: string): string | null {
    const match = document.cookie
        .split('; ')
        .find((cookie) => cookie.startsWith(`${name}=`))

    return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

/**
 * Whether a keyboard event matches one of Filament's key bindings (`mod+k`, `ctrl+shift+f`…), as Mousetrap reads
 * them: `mod` is Command on Apple platforms and Control elsewhere.
 */
export function matchesKeyBinding(
    event: Pick<
        KeyboardEvent,
        'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'
    >,
    binding: string,
    isApple: boolean,
): boolean {
    const parts = binding.toLowerCase().split('+')
    const key = parts.pop()

    if (!key || event.key.toLowerCase() !== key) {
        return false
    }

    const wants = {
        meta:
            parts.includes('meta') ||
            parts.includes('command') ||
            (isApple && parts.includes('mod')),
        ctrl: parts.includes('ctrl') || (!isApple && parts.includes('mod')),
        alt: parts.includes('alt') || parts.includes('option'),
        shift: parts.includes('shift'),
    }

    return (
        wants.meta === event.metaKey &&
        wants.ctrl === event.ctrlKey &&
        wants.alt === event.altKey &&
        wants.shift === event.shiftKey
    )
}

/**
 * Saves an editable column's cell through the page's `column` endpoint. The server resolves the table (the page's,
 * or the relation manager's or widget's named in `table`), the column and the record again, and answers
 * `{error: null}` after saving, or `422` with the column's error. Any other answer throws.
 */
export async function updateColumnStateRequest(body: {
    _column: string
    _record: string
    _value: unknown
    _table: Record<string, string>
}): Promise<{ error: string | null }> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Filament-Endpoint': 'column',
        'X-Requested-With': 'XMLHttpRequest',
    }

    const xsrfToken = readCookie('XSRF-TOKEN')

    if (xsrfToken) {
        headers['X-XSRF-TOKEN'] = xsrfToken
    }

    const response = await fetch(window.location.href, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        credentials: 'same-origin',
    })

    if (!response.ok && response.status !== 422) {
        throw new Error(
            `Filament's [column] endpoint answered ${response.status}.`,
        )
    }

    return (await response.json()) as { error: string | null }
}
