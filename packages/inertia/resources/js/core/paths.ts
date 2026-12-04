export type State = Record<string, unknown>

export function getPath(
    state: unknown,
    path: string | null | undefined,
): unknown {
    if (path === null || path === undefined || path === '') {
        return state
    }

    let value: unknown = state

    for (const segment of path.split('.')) {
        if (
            value === null ||
            value === undefined ||
            typeof value !== 'object'
        ) {
            return undefined
        }

        value = (value as Record<string, unknown>)[segment]
    }

    return value
}

/**
 * Returns a copy of `state` with `value` at `path`. Objects on the path are copied, so the
 * previous state is never mutated and stores can compare snapshots by reference.
 */
export function setPath<T>(state: T, path: string, value: unknown): T {
    const segments = path.split('.')
    const root = copyContainer(state, segments[0])

    let target = root

    segments.forEach((segment, index) => {
        if (index === segments.length - 1) {
            target[segment] = value

            return
        }

        target[segment] = copyContainer(target[segment], segments[index + 1])

        target = target[segment] as Record<string, unknown>
    })

    return root as T
}

/**
 * Copies an object or array on a path. PHP sends an empty associative array as `[]`, so an array is
 * turned into an object when the next segment is not a list index, or the key would be lost in JSON.
 */
function copyContainer(
    container: unknown,
    nextSegment: string,
): Record<string, unknown> {
    if (Array.isArray(container)) {
        if (/^\d+$/.test(nextSegment)) {
            return [...container] as unknown as Record<string, unknown>
        }

        return { ...container } as Record<string, unknown>
    }

    return { ...((container ?? {}) as Record<string, unknown>) }
}

/**
 * Resolves a `$get()` path the way Filament's `Get` utility does: relative to the
 * component's container, with `../` moving up one level and a leading `/` for absolute paths.
 */
export function resolveRelativePath(
    path: string,
    containerStatePath: string | null | undefined,
): string {
    if (path.startsWith('/')) {
        return path.slice(1)
    }

    const containerSegments = containerStatePath
        ? containerStatePath.split('.')
        : []

    let relative = path

    while (relative.startsWith('../')) {
        containerSegments.pop()
        relative = relative.slice(3)
    }

    return [...containerSegments, relative].filter(Boolean).join('.')
}
