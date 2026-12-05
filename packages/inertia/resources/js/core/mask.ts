/**
 * Input masks as `TextInput::mask()` defines them, with the same template syntax and results as Alpine's mask
 * plugin, which the Blade text input uses: `9` is a digit, `a` a letter, `*` either, and any other character is
 * inserted as it is. A dynamic mask (`RawJs`) is an expression of `$input` that returns a template, and may use
 * `$money()`.
 */

const WILDCARDS: Record<string, RegExp> = {
    '9': /[0-9]/,
    a: /[a-zA-Z]/,
    '*': /[a-zA-Z0-9]/,
}

function isWildcard(character: string): boolean {
    return character in WILDCARDS
}

/** The characters of the input that fill the template's wildcards, without its literal characters. */
export function stripDown(template: string, input: string): string {
    let remaining = input
    let output = ''
    let wildcardTemplate = ''

    for (const character of template) {
        if (isWildcard(character)) {
            wildcardTemplate += character

            continue
        }

        const index = remaining.indexOf(character)

        if (index !== -1) {
            remaining = remaining.slice(0, index) + remaining.slice(index + 1)
        }
    }

    for (const wildcard of wildcardTemplate) {
        const index = Array.from(remaining).findIndex((character) =>
            WILDCARDS[wildcard].test(character),
        )

        if (index === -1) {
            break
        }

        output += remaining[index]
        remaining = remaining.slice(0, index) + remaining.slice(index + 1)
    }

    return output
}

/** Fills the template's wildcards with the characters, inserting its literal characters on the way. */
export function buildUp(template: string, input: string): string {
    const characters = Array.from(input)
    let output = ''

    for (const character of template) {
        if (!isWildcard(character)) {
            output += character

            continue
        }

        if (characters.length === 0) {
            break
        }

        output += characters.shift()
    }

    return output
}

export function formatInput(template: string, input: string): string {
    return buildUp(template, stripDown(template, input))
}

/** The template for a money amount, as Alpine's `$money()` builds it. */
export function money(
    input: string,
    delimiter = '.',
    thousands?: string | null,
    precision = 2,
): string {
    if (input === '-') {
        return '-'
    }

    if (/^\D+$/.test(input)) {
        return '9'
    }

    const thousandsSeparator =
        thousands === null || thousands === undefined
            ? delimiter === ','
                ? '.'
                : ','
            : thousands

    const addThousands = (value: string) => {
        let output = ''
        let counter = 0

        for (let index = value.length - 1; index >= 0; index--) {
            if (value[index] === thousandsSeparator) {
                continue
            }

            if (counter === 3) {
                output = value[index] + thousandsSeparator + output
                counter = 0
            } else {
                output = value[index] + output
            }

            counter++
        }

        return output
    }

    const minus = input.startsWith('-') ? '-' : ''
    const escapedDelimiter = delimiter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const stripped = input.replace(
        new RegExp(`[^0-9${escapedDelimiter}]`, 'g'),
        '',
    )
    let template = minus + addThousands('9'.repeat(stripped.split(delimiter)[0].length))

    if (precision > 0 && input.includes(delimiter)) {
        template += delimiter + '9'.repeat(precision)
    }

    return template
}

/**
 * Applies a static template, or a dynamic mask given as a JavaScript expression of `$input` (developer-authored in
 * PHP, as `RawJs`), to what was typed.
 */
export function applyMask(
    mask: string | { code: string } | null | undefined,
    input: string,
): string {
    if (!mask) {
        return input
    }

    if (typeof mask === 'string') {
        return formatInput(mask, input)
    }

    // The expression is authored by the application developer in PHP, never by end users.
    // eslint-disable-next-line no-new-func
    const template = new Function('$input', '$money', `return (${mask.code})`)(
        input,
        money,
    ) as string

    if (typeof template !== 'string') {
        return input
    }

    // `$money()` returns the formatted value's template; a template's literal characters may already be in the input.
    return formatInput(template, input)
}
