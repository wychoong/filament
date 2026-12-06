/**
 * Sends a live field's change to the server (`->live()` in PHP), debounced, or on blur with `->live(onBlur: true)`.
 * The value before the first change is sent too, as `$old` for hooks. Shared by the front-end adapters, which call
 * `onChange()` with the value before each change and `onBlur()` when the input loses focus.
 */
export type LiveField = {
    statePath: string | null
    props: Record<string, any>
}

export type LiveUpdater = {
    onChange: (previousValue: unknown) => void
    onBlur: () => void
    dispose: () => void
}

/**
 * Milliseconds from a debounce given in PHP as a number of milliseconds, or as `500ms` or `1s`.
 */
export function parseDuration(duration: unknown): number {
    const value = Number.parseFloat(String(duration ?? 0)) || 0

    return /\ds$/.test(String(duration)) ? value * 1000 : value
}

export function createLiveUpdater(
    getField: () => LiveField,
    refreshSchema: (statePath: string, oldValue: unknown) => void,
): LiveUpdater {
    let timeout: ReturnType<typeof setTimeout> | null = null
    let oldValue: { value: unknown } | null = null

    const send = () => {
        const { statePath } = getField()

        if (!oldValue || !statePath) {
            return
        }

        const { value } = oldValue
        oldValue = null

        refreshSchema(statePath, value)
    }

    return {
        onChange: (previousValue) => {
            const { statePath, props } = getField()

            if (!props.isLive || !statePath) {
                return
            }

            oldValue ??= { value: previousValue }

            if (props.isLiveOnBlur) {
                return
            }

            if (timeout) {
                clearTimeout(timeout)
            }

            timeout = setTimeout(send, parseDuration(props.liveDebounce))
        },
        onBlur: () => {
            const { props } = getField()

            if (props.isLive && props.isLiveOnBlur) {
                send()
            }
        },
        dispose: () => {
            if (timeout) {
                clearTimeout(timeout)
            }
        },
    }
}
