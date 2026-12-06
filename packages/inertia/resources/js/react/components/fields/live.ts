import { useEffect, useRef } from 'react'
import { createLiveUpdater, type LiveUpdater } from '../../../core/live.ts'
import { usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'

/**
 * Sends a live field's change to the server (`->live()` in PHP), debounced, or on blur with
 * `->live(onBlur: true)`, through the shared `createLiveUpdater()`. The value before the first change is sent too,
 * as `$old` for hooks.
 */
export function useLiveUpdates(node: FilamentComponentProps['node']) {
    const { refreshSchema } = usePage()
    const latest = useRef({ node, refreshSchema })
    latest.current = { node, refreshSchema }

    const updater = useRef<LiveUpdater | null>(null)
    updater.current ??= createLiveUpdater(
        () => latest.current.node,
        (statePath, oldValue) =>
            latest.current.refreshSchema(statePath, oldValue),
    )

    useEffect(() => () => updater.current?.dispose(), [])

    return { onChange: updater.current.onChange, onBlur: updater.current.onBlur }
}
