// The colour picker's vanilla-colorful custom elements, the ones the Blade colour picker uses: which element shows
// each of the field's formats, and loading them once, in their own chunk, when the first colour picker opens.

const PICKER_TAGS: Record<string, string> = {
    hsl: 'hsl-string-color-picker',
    rgb: 'rgb-string-color-picker',
    rgba: 'rgba-string-color-picker',
    hex: 'hex-color-picker',
}

/** The custom element of a format (`hex`, `rgb`, `rgba`, `hsl`), hex for an unknown one. */
export function colorPickerTag(format: string | null | undefined): string {
    return PICKER_TAGS[format ?? 'hex'] ?? PICKER_TAGS.hex
}

let pickersLoaded: Promise<unknown> | null = null

export function loadColorPickers(): Promise<unknown> {
    pickersLoaded ??= import('./color-picker-elements.ts')

    return pickersLoaded
}

/** The colour a `color-changed` event of a picker carries. */
export function colorChangedValue(event: Event): string {
    return (event as CustomEvent<{ value: string }>).detail.value
}
