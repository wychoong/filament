import type { Text } from './types.ts'

/** A select option as the field sends it. */
export type SelectOption = {
    value: string
    label: Text
    group: string | null
    isDisabled: boolean
}

export type JsOption =
    | { value: string; label: string; isDisabled?: boolean }
    | { label: string; options: JsOption[] }

/** Options as `transformOptionsForJs()` returns them (search results), as the field's own option shape. */
export function fromJsOptions(
    options: JsOption[],
    isHtmlAllowed: boolean,
    group: string | null = null,
): SelectOption[] {
    return options.flatMap((option) =>
        'options' in option
            ? fromJsOptions(option.options, isHtmlAllowed, option.label)
            : [
                  {
                      value: String(option.value),
                      label: isHtmlAllowed
                          ? { html: String(option.label) }
                          : String(option.label),
                      group,
                      isDisabled: Boolean(option.isDisabled),
                  },
              ],
    )
}

export function groupOptions(options: SelectOption[]) {
    const groups = new Map<string | null, SelectOption[]>()

    for (const option of options) {
        groups.set(option.group, [...(groups.get(option.group) ?? []), option])
    }

    return groups
}

export function toStringValue(value: unknown): string | null {
    if (value === null || value === undefined || value === '') {
        return null
    }

    return String(value)
}

