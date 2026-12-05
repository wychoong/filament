import { useEffect, useRef } from 'react'
import { usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'

/**
 * Sends a live field's change to the server (`->live()` in PHP), debounced, or on blur with
 * `->live(onBlur: true)`. The value before the first change is sent too, as `$old` for hooks.
 */
/**
 * Milliseconds from a debounce given in PHP as a number of milliseconds, or as `500ms` or `1s`.
 */
function parseDuration(duration: unknown): number {
    const value = Number.parseFloat(String(duration ?? 0)) || 0

    return /\ds$/.test(String(duration)) ? value * 1000 : value
}

export function useLiveUpdates(node: FilamentComponentProps['node']) {
    const { refreshSchema } = usePage()
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
    const oldValue = useRef<{ value: unknown } | null>(null)

    useEffect(
        () => () => {
            if (timeout.current) {
                clearTimeout(timeout.current)
            }
        },
        [],
    )

    const send = () => {
        if (!oldValue.current || !node.statePath) {
            return
        }

        const { value } = oldValue.current
        oldValue.current = null

        refreshSchema(node.statePath, value)
    }

    return {
        onChange: (previousValue: unknown) => {
            if (!node.props.isLive || !node.statePath) {
                return
            }

            oldValue.current ??= { value: previousValue }

            if (node.props.isLiveOnBlur) {
                return
            }

            if (timeout.current) {
                clearTimeout(timeout.current)
            }

            const debounce = parseDuration(node.props.liveDebounce)
            timeout.current = setTimeout(send, debounce)
        },
        onBlur: () => {
            if (node.props.isLive && node.props.isLiveOnBlur) {
                send()
            }
        },
    }
}

