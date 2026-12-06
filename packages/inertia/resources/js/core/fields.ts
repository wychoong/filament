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
            .map((separator) =>
                separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            )
            .join('|'),
    )

    return text
        .split(pattern)
        .map((tag) => tag.trim())
        .filter((tag) => tag !== '')
}

/** The tags `text` adds: split at the split keys, without the ones already there. */
export function newTags(
    tags: string[],
    text: string,
    splitKeys: string[],
): string[] {
    return splitTags(text, splitKeys).filter((tag) => !tags.includes(tag))
}

/**
 * What a key press in a tags input does: add the typed text (Enter, or a split key with text typed), remove the
 * last tag (Backspace in an empty input), or nothing.
 */
export function tagsInputKeyAction(
    eventKey: string,
    typed: string,
    tagCount: number,
    splitKeys: string[],
): 'add' | 'removeLast' | null {
    const key = eventKey === ' ' ? 'Space' : eventKey

    if (key === 'Enter' || splitKeys.includes(key)) {
        return typed.trim() === '' && key !== 'Enter' ? null : 'add'
    }

    return key === 'Backspace' && typed === '' && tagCount > 0
        ? 'removeLast'
        : null
}

/**
 * Whether text entered in a tags input is added at once rather than kept as typed: a suggestion picked from the
 * datalist (`insertReplacementText`, or no input type for a suggestion's text), or text holding a split character
 * (typed fast, pasted or filled in).
 */
export function addsTagsAtOnce(
    text: string,
    inputType: string | undefined,
    suggestions: string[],
    splitKeys: string[],
): boolean {
    if (
        inputType === 'insertReplacementText' ||
        (inputType === undefined && suggestions.includes(text))
    ) {
        return true
    }

    return (
        splitKeys.some((key) => key.length === 1 && text.includes(key)) ||
        (splitKeys.includes('Space') && text.includes(' '))
    )
}

/** Whether a tags input's tags can be dragged: `reorderable()`, enabled, and more than one tag, none repeated. */
export function areTagsReorderable(
    tags: string[],
    isReorderable: boolean,
    isDisabled: boolean,
): boolean {
    return (
        isReorderable &&
        !isDisabled &&
        tags.length > 1 &&
        new Set(tags).size === tags.length
    )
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

export type KeyValueRow = { id: number; key: string; value: string }

let nextKeyValueRowId = 1

/** An empty key-value row, with an id of its own. */
export function emptyKeyValueRow(): KeyValueRow {
    return { id: nextKeyValueRowId++, key: '', value: '' }
}

/** Rows with ids, and one empty row to type into when there are none, as `key-value.js` starts. */
export function keyValueRows(state: unknown): KeyValueRow[] {
    const rows = rowsFromState(state).map((row) => ({
        ...row,
        id: nextKeyValueRowId++,
    }))

    return rows.length ? rows : [emptyKeyValueRow()]
}

/** The rows after deleting one, keeping an empty row to type into when it was the last. */
export function withoutKeyValueRow(
    rows: KeyValueRow[],
    id: number,
): KeyValueRow[] {
    const remaining = rows.filter((row) => row.id !== id)

    return remaining.length ? remaining : [emptyKeyValueRow()]
}

/** A reordering message (`:label`, `:position`, `:count`) filled in. */
export function reorderingMessage(
    template: unknown,
    label: string,
    position: number,
    count: number,
): string {
    return String(template ?? '')
        .replaceAll(':label', label)
        .replaceAll(':position', String(position))
        .replaceAll(':count', String(count))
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

/** A one-time code input's value: the state's digits, at most `length` of them. */
export function oneTimeCodeValue(state: unknown, length: number): string {
    return String(state ?? '')
        .replace(/\D/g, '')
        .slice(0, length)
}

/**
 * `submitOnCompletion()`: submits the form around the input once every digit is filled, once per code, after the
 * store has the code (as the Alpine component waits for Livewire's state), unless the form's own validation refuses.
 * `reset()` forgets the last submitted code when a digit is removed.
 */
export function createOneTimeCodeSubmitter(
    getElement: () => HTMLElement | null | undefined,
): {
    commit: (code: string, length: number, shouldSubmit: boolean) => void
    reset: () => void
} {
    let lastSubmitted: string | null = null

    return {
        commit(code, length, shouldSubmit) {
            if (!shouldSubmit || code.length < length) {
                lastSubmitted = null

                return
            }

            if (code === lastSubmitted) {
                return
            }

            lastSubmitted = code

            setTimeout(() => {
                const form = getElement()?.closest('form')

                if (!form || (!form.noValidate && !form.reportValidity())) {
                    return
                }

                form.requestSubmit()
            })
        },
        reset() {
            lastSubmitted = null
        },
    }
}
