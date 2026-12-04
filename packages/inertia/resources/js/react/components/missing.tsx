import { useEffect } from 'react'
import type { FilamentComponentProps } from '../registry.tsx'

const reported = new Set<string>()

/**
 * Shown for a component whose view name has no registered front-end component, so it is never a
 * silent blank. The view name is logged once as a console error. `window.filamentThrowOnMissingComponents`
 * (set in tests) turns it into an error.
 */
export function Missing({ node }: FilamentComponentProps) {
    return <MissingView view={node.type} />
}

export function MissingView({ view }: { view: string }) {
    if (
        (window as { filamentThrowOnMissingComponents?: boolean })
            .filamentThrowOnMissingComponents
    ) {
        throw new Error(`[${view}] is not available in the React front end.`)
    }

    useEffect(() => {
        if (reported.has(view)) {
            return
        }

        reported.add(view)

        console.error(
            `[${view}] is not available in the React front end. Register a component for it with registerComponents().`,
        )
    }, [view])

    return (
        <div
            className="fi-inertia-missing-component"
            data-missing-component={view}
            role="note"
        >
            [{view}] is not available in the React front end.
        </div>
    )
}
