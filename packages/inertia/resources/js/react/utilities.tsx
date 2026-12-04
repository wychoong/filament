import type { CSSProperties, HTMLAttributes } from 'react'
import type { Text } from '../core/types.ts'

/**
 * Props that render serialised text inside an element: plain text as children, and text the
 * developer marked as HTML (`Htmlable` in PHP) as inner HTML.
 */
export function textProps(
    text: Text,
): Pick<HTMLAttributes<HTMLElement>, 'children' | 'dangerouslySetInnerHTML'> {
    if (text && typeof text === 'object') {
        return { dangerouslySetInnerHTML: { __html: text.html } }
    }

    return { children: text ?? null }
}

export function isFilled(text: unknown): boolean {
    if (text === null || text === undefined) {
        return false
    }

    if (typeof text === 'object' && 'html' in (text as object)) {
        return String((text as { html: string }).html).trim() !== ''
    }

    return String(text).trim() !== ''
}

export function plainText(text: Text): string {
    if (text && typeof text === 'object') {
        const element = document.createElement('div')
        element.innerHTML = text.html

        return element.textContent ?? ''
    }

    return text ?? ''
}

export function classNames(
    ...classes: Array<
        | string
        | false
        | null
        | undefined
        | Record<string, boolean | null | undefined>
    >
): string {
    const result: string[] = []

    for (const entry of classes) {
        if (!entry) {
            continue
        }

        if (typeof entry === 'string') {
            result.push(entry)

            continue
        }

        for (const [name, isActive] of Object.entries(entry)) {
            if (isActive) {
                result.push(name)
            }
        }
    }

    return result.join(' ')
}

/**
 * Turns a CSS declaration string built on the server (`--cols-lg: repeat(2, minmax(0, 1fr))`)
 * into a React style object. Custom properties keep their names.
 */
export function parseStyle(
    style: string | null | undefined,
): CSSProperties | undefined {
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

        const name = property.startsWith('--')
            ? property
            : property.replace(/-([a-z])/g, (_, letter: string) =>
                  letter.toUpperCase(),
              )

        result[name] = value
    }

    return result as CSSProperties
}
