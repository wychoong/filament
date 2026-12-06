/** A copyable text item or entry, as the server sends it. */
export type CopyableData = {
    state: string
    message: string
    duration: number
    label: string
    failureMessage: string
}

/**
 * The copy behaviour of `filamentCopyable`, shared by the adapters: a press copies the state and shows the copy
 * message (through `setFeedback`) for the message's duration. Inside a link or button the message is shown as soon
 * as the copy starts; on its own (`isStandalone`), after it, or the failure message if the copy fails, and Enter
 * and Space press it.
 */
/** The parts of a DOM or framework (React's synthetic) event the copy behaviour reads. */
export type CopyableEvent = {
    preventDefault: () => void
    stopPropagation: () => void
    target: EventTarget | null
    currentTarget: EventTarget | null
    key?: string
    repeat?: boolean
}

export function createCopyable(
    getCopyable: () => CopyableData | null | undefined,
    isStandalone: () => boolean,
    setFeedback: (message: string | null) => void,
) {
    let feedbackTimeout: ReturnType<typeof setTimeout> | null = null
    let isCopying = false

    const showFeedback = (message: string) => {
        if (feedbackTimeout) {
            clearTimeout(feedbackTimeout)
        }

        setFeedback(message)

        feedbackTimeout = setTimeout(
            () => setFeedback(null),
            getCopyable()?.duration ?? 2000,
        )
    }

    return {
        copy: async (event: CopyableEvent) => {
            const copyable = getCopyable()

            if (!copyable) {
                return
            }

            event.preventDefault()
            event.stopPropagation()

            if (!isStandalone()) {
                window.navigator.clipboard
                    .writeText(copyable.state)
                    .catch(() => {})
                showFeedback(copyable.message)

                return
            }

            if (isCopying) {
                return
            }

            isCopying = true

            try {
                await window.navigator.clipboard.writeText(copyable.state)
                showFeedback(copyable.message)
            } catch {
                showFeedback(copyable.failureMessage)
            } finally {
                isCopying = false
            }
        },
        onKeyDown: (event: CopyableEvent) => {
            if (!isStandalone() || event.target !== event.currentTarget) {
                return
            }

            if (event.key === 'Enter') {
                event.preventDefault()

                if (!event.repeat) {
                    ;(event.currentTarget as HTMLElement).click()
                }
            }

            if (event.key === ' ') {
                event.preventDefault()
            }
        },
        onKeyUp: (event: CopyableEvent) => {
            if (
                isStandalone() &&
                event.key === ' ' &&
                event.target === event.currentTarget
            ) {
                event.preventDefault()
                ;(event.currentTarget as HTMLElement).click()
            }
        },
        dispose: () => {
            if (feedbackTimeout) {
                clearTimeout(feedbackTimeout)
            }
        },
    }
}
