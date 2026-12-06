const reported = new Set<string>()

/**
 * Logs a view name with no registered front-end component once, as a console error, so it is never a silent blank.
 */
export function reportMissingView(view: string): void {
    if (reported.has(view)) {
        return
    }

    reported.add(view)

    console.error(
        `[${view}] is not available in the Vue front end. Register a component for it with registerComponents().`,
    )
}
