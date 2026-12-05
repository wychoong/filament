/**
 * Pure helpers of the field components, kept here so they can be unit tested without React.
 */

/**
 * Moves an item of a list to another index, for reordering by dragging or with the keyboard.
 */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
    if (from === to || from < 0 || to < 0 || from >= items.length) {
        return items
    }

    const result = [...items]
    const [item] = result.splice(from, 1)
    result.splice(Math.min(to, result.length), 0, item)

    return result
}

/**
 * Splits what was typed into tags at the field's split keys (Enter is always one), as `tags-input.js` does.
 */
export function splitTags(text: string, splitKeys: string[]): string[] {
    const separators = splitKeys
        .filter((key) => key !== 'Enter' && key !== 'Tab')
        .map((key) => (key === 'Space' ? ' ' : key))

    if (separators.length === 0) {
        return [text.trim()].filter((tag) => tag !== '')
    }

    const pattern = new RegExp(
        separators
            .map((separator) => separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('|'),
    )

    return text
        .split(pattern)
        .map((tag) => tag.trim())
        .filter((tag) => tag !== '')
}

/**
 * The rows of a key-value state: a list of `{key, value}` (the state cast's shape), or an object.
 */
export function rowsFromState(
    state: unknown,
): Array<{ key: string; value: string }> {
    const text = (value: unknown) =>
        value === null || value === undefined ? '' : String(value)

    if (Array.isArray(state)) {
        return state
            .filter((row) => row && typeof row === 'object')
            .map((row) => ({ key: text(row.key), value: text(row.value) }))
    }

    if (!state || typeof state !== 'object') {
        return []
    }

    return Object.entries(state as Record<string, unknown>).map(
        ([key, value]) => ({ key, value: text(value) }),
    )
}

/**
 * The state of the rows, as `key-value.js` writes it: a list of `{key, value}`, without rows that have no key.
 */
export function stateFromRows(
    rows: Array<{ key: string; value: string }>,
): Array<{ key: string; value: string }> {
    return rows
        .filter((row) => row.key !== '' && row.key !== null)
        .map(({ key, value }) => ({ key, value }))
}

/**
 * Normalises text for searching options as `checkbox-list.js` does: lower case, without accents.
 */
export function normalizeSearchText(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
}

/**
 * Whether a file matches accepted types given as MIME types (`image/png`), wildcards (`image/*`) or extensions
 * (`.pdf`), as `acceptedFileTypes()` lists them. Without accepted types, any file.
 */
export function acceptsFile(
    file: { name: string; type: string },
    acceptedTypes: string[] | null | undefined,
): boolean {
    if (!acceptedTypes || acceptedTypes.length === 0) {
        return true
    }

    const name = file.name.toLowerCase()
    const type = (file.type || '').toLowerCase()

    return acceptedTypes.some((accepted) => {
        const candidate = accepted.trim().toLowerCase()

        if (candidate.startsWith('.')) {
            return name.endsWith(candidate)
        }

        if (candidate.endsWith('/*')) {
            return type.startsWith(candidate.slice(0, -1))
        }

        return type === candidate
    })
}

/** A file size for people: bytes, KB, MB or GB, as FilePond shows it. */
export function formatFileSize(bytes: number): string {
    if (bytes < 1000) {
        return `${bytes} bytes`
    }

    const units = ['KB', 'MB', 'GB']
    let size = bytes / 1000
    let unit = 0

    while (size >= 1000 && unit < units.length - 1) {
        size /= 1000
        unit++
    }

    return `${size.toFixed(size >= 100 ? 0 : 1)} ${units[unit]}`
}
