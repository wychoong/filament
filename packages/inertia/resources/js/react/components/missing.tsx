import type { FilamentComponentProps } from '../registry.tsx'

declare const process: { env: { NODE_ENV?: string } }

/**
 * Shown for a component that has a Blade view but no front-end component, so it is never a silent
 * blank. `window.filamentThrowOnMissingComponents` (set in tests) turns it into an error.
 */
export function Missing({ node }: FilamentComponentProps) {
    const description =
        node.type === 'missing' ? (node.props?.class ?? 'component') : node.type

    if (
        (window as { filamentThrowOnMissingComponents?: boolean })
            .filamentThrowOnMissingComponents
    ) {
        throw new Error(
            `[${description}] is not available in the React front end.`,
        )
    }

    return (
        <div
            className="fi-inertia-missing-component"
            data-missing-component={description}
            role="note"
        >
            [{description}] is not available in the React front end.
        </div>
    )
}
