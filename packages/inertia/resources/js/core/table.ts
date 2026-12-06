import type { HtmlAttributes, Text } from './types.ts'

export type QueryValue = string | number | null | Record<string, unknown>

/**
 * Adds a parameter to a query string, with nested values in brackets as PHP reads them
 * (`filters[kind][value]=one`). Empty values are left out.
 */
function appendParameter(
    query: URLSearchParams,
    name: string,
    value: unknown,
): void {
    if (value === null || value === undefined || value === '') {
        return
    }

    if (Array.isArray(value)) {
        value.forEach((item, index) =>
            appendParameter(query, `${name}[${index}]`, item),
        )

        return
    }

    if (typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) {
            appendParameter(query, `${name}[${key}]`, item)
        }

        return
    }

    if (typeof value === 'boolean') {
        query.append(name, value ? '1' : '0')

        return
    }

    query.append(name, String(value))
}

/**
 * The current URL with some query string parameters replaced. A `null` value removes the parameter.
 */
export function tableUrl(
    href: string,
    changes: Record<string, QueryValue | undefined>,
): string {
    const url = new URL(href)
    const query = new URLSearchParams()

    for (const [name, value] of url.searchParams) {
        const baseName = name.split('[')[0]

        if (baseName in changes) {
            continue
        }

        query.append(name, value)
    }

    for (const [name, value] of Object.entries(changes)) {
        appendParameter(query, name, value)
    }

    url.search = query.toString()

    return url.toString()
}

/**
 * Chooses the form of a pluralised translation (`1 record selected|:count records selected`), as
 * Laravel's `trans_choice()` does for the simple and the `{n}` / `[a,b]` forms.
 */
export function pluralize(
    translation: string,
    count: number,
    replacements: Record<string, string>,
): string {
    const forms = translation.split('|')
    let chosen = forms.length > 1 && count !== 1 ? forms[1] : forms[0]

    for (const form of forms) {
        const match = form.match(/^[{[]([^\]}]*)[\]}]\s*(.*)$/s)

        if (!match) {
            continue
        }

        const [from, to = from] = match[1].split(',')
        const isInRange =
            (from === '*' || count >= Number(from)) &&
            (to === '*' || count <= Number(to))

        if (isInRange) {
            chosen = match[2]

            break
        }
    }

    return Object.entries(replacements).reduce(
        (result, [key, value]) => result.replaceAll(`:${key}`, value),
        chosen.replace(/^[{[][^\]}]*[\]}]\s*/, ''),
    )
}

/** A cell of the grouped header row (`Table::getFrontendColumnGroups()`). */
export type ColumnGroupCell = {
    label: Text
    colspan: number
    class: string | null
    style: string | null
}

/** A summarizer's data (`Summarizer::toFrontendArray()`). */
export type SummarizerNode = {
    type: string
    attributes?: HtmlAttributes
    label?: string | null
    labelClass?: string
    value?: Text
    from?: string | null
    to?: string | null
    items?: Array<
        | string
        | { count: number; icon: string | null; attributes: HtmlAttributes }
    >
    isBulleted?: boolean
}

export type SummaryRowNode = {
    class: string
    cells: Array<{
        tag: 'th' | 'td'
        class: string
        colspan: number
        heading: string | null
        summarizers: SummarizerNode[]
    }>
}
