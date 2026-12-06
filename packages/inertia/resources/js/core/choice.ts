import { normalizeSearchText } from './fields.ts'
import { plainText } from './text.ts'
import type { Text } from './types.ts'

/** An option of a radio, checkbox list or toggle buttons field. */
export type ChoiceOption = {
    value: string
    label: Text
    description?: Text
    isDisabled: boolean
}

/** Whether a field's state is an option's value (booleans as `1` / `0`, as Blade compares them). */
export function isSameValue(a: unknown, b: string): boolean {
    if (a === null || a === undefined) {
        return false
    }

    if (typeof a === 'boolean') {
        return (a ? '1' : '0') === b
    }

    return String(a) === b
}

/** The state of a multiple choice field as option values. */
export function selectedValues(value: unknown): string[] {
    return (Array.isArray(value) ? value : []).map(String)
}

/** The options a checkbox list's search shows: matching the label or the description, ignoring case and accents. */
export function filterChoiceOptions<T extends ChoiceOption>(
    options: T[],
    search: string,
): T[] {
    const normalizedSearch = normalizeSearchText(search)

    return options.filter(
        (option) =>
            !normalizedSearch ||
            normalizeSearchText(plainText(option.label)).includes(
                normalizedSearch,
            ) ||
            normalizeSearchText(plainText(option.description ?? '')).includes(
                normalizedSearch,
            ),
    )
}

/** "Select all" / "Deselect all" over the enabled options shown. */
export function toggleAllValues(
    selected: string[],
    visibleOptions: ChoiceOption[],
): string[] {
    const values = visibleOptions
        .filter((option) => !option.isDisabled)
        .map((option) => option.value)

    return areAllValuesSelected(selected, visibleOptions)
        ? selected.filter((candidate) => !values.includes(candidate))
        : [...new Set([...selected, ...values])]
}

export function areAllValuesSelected(
    selected: string[],
    visibleOptions: ChoiceOption[],
): boolean {
    const values = visibleOptions
        .filter((option) => !option.isDisabled)
        .map((option) => option.value)

    return values.length > 0 && values.every((value) => selected.includes(value))
}

export function withValue(
    selected: string[],
    value: string,
    isChecked: boolean,
): string[] {
    return isChecked
        ? [...selected, value]
        : selected.filter((candidate) => candidate !== value)
}
