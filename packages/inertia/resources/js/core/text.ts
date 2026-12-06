import type { Text } from './types.ts'

/**
 * Whether serialised text (plain, or HTML the developer marked as such) has anything to show.
 */
export function isFilled(text: unknown): boolean {
    if (text === null || text === undefined) {
        return false
    }

    if (typeof text === 'object' && 'html' in (text as object)) {
        return String((text as { html: string }).html).trim() !== ''
    }

    return String(text).trim() !== ''
}

/**
 * Serialised text without its markup, for attributes such as `title` and `aria-label`.
 */
export function plainText(text: Text): string {
    if (text && typeof text === 'object') {
        const element = document.createElement('div')
        element.innerHTML = text.html

        return element.textContent ?? ''
    }

    return text ?? ''
}

/**
 * Turns a CSS declaration string built on the server (`--cols-lg: repeat(2, minmax(0, 1fr))`) into a map of
 * properties. Custom properties keep their names; others are camel-cased when `camelCase` is set (React's style
 * objects), and kept as they are otherwise (Vue's).
 */
export function parseStyleDeclarations(
    style: string | null | undefined,
    camelCase = false,
): Record<string, string> | undefined {
    if (!style) {
        return undefined
    }

    const result: Record<string, string> = {}

    for (const declaration of style.split(';')) {
        const separatorIndex = declaration.indexOf(':')

        if (separatorIndex === -1) {
            continue
        }

        const property = declaration.slice(0, separatorIndex).trim()
        const value = declaration.slice(separatorIndex + 1).trim()

        if (!property) {
            continue
        }

        const name =
            camelCase && !property.startsWith('--')
                ? property.replace(/-([a-z])/g, (_, letter: string) =>
                      letter.toUpperCase(),
                  )
                : property

        result[name] = value
    }

    return result
}
