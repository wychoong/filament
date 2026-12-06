import type { CSSProperties, HTMLAttributes } from 'react'
import { parseStyleDeclarations } from '../core/text.ts'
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

export { isFilled, plainText } from '../core/text.ts'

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
    return parseStyleDeclarations(style, true) as CSSProperties | undefined
}
