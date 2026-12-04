import { useEffect, useRef, useState } from 'react'
import type { NotificationNode } from '../../core/types.ts'
import { classNames, isFilled, textProps } from '../utilities.tsx'
import { Icon } from './icon.tsx'

/**
 * Toast notifications, with the markup of `Notification::toEmbeddedHtml()` inside the `fi-no`
 * container of the notifications Livewire component.
 */
export function Notifications({
    notifications,
}: {
    notifications: NotificationNode[]
}) {
    const [visible, setVisible] = useState<NotificationNode[]>([])

    useEffect(() => {
        if (!notifications.length) {
            return
        }

        setVisible((current) => [
            ...current,
            ...notifications.filter(
                (notification) =>
                    !current.some(
                        (existing) => existing.id === notification.id,
                    ),
            ),
        ])
    }, [notifications])

    const close = (id: string) =>
        setVisible((current) =>
            current.filter((notification) => notification.id !== id),
        )

    return (
        <div data-filament-notifications="mounted">
            <div
                className="fi-no fi-align-right fi-vertical-align-start"
                role="status"
                aria-atomic="false"
            >
                {visible.map((notification) => (
                    <NotificationToast
                        key={notification.id}
                        notification={notification}
                        onClose={() => close(notification.id)}
                    />
                ))}
            </div>
        </div>
    )
}

/**
 * The toast is `invisible` in Filament's CSS until shown, and enters and leaves with the same
 * `fi-transition-*` classes the Alpine component uses.
 */
function NotificationToast({
    notification,
    onClose: remove,
}: {
    notification: NotificationNode
    onClose: () => void
}) {
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
    const [transition, setTransition] = useState<
        'fi-transition-enter-start' | 'fi-transition-leave-end' | null
    >('fi-transition-enter-start')

    useEffect(() => {
        const frame = requestAnimationFrame(() =>
            requestAnimationFrame(() => setTransition(null)),
        )

        return () => cancelAnimationFrame(frame)
    }, [])

    const onClose = () => {
        setTransition('fi-transition-leave-end')
        setTimeout(remove, 300)
    }

    const startTimer = () => {
        if (notification.duration === 'persistent') {
            return
        }

        timeout.current = setTimeout(onClose, notification.duration)
    }

    const stopTimer = () => {
        if (timeout.current) {
            clearTimeout(timeout.current)
        }
    }

    useEffect(() => {
        startTimer()

        return stopTimer
    }, [])

    const hasTitle = isFilled(notification.title)
    const hasBody = isFilled(notification.body)
    const hasDate = isFilled(notification.date)

    return (
        <div
            role={notification.status === 'danger' ? 'alert' : undefined}
            className={classNames(notification.class, transition)}
            style={{ visibility: 'visible' }}
            onMouseEnter={stopTimer}
            onMouseLeave={startTimer}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    onClose()
                }
            }}
        >
            <Icon
                icon={notification.icon}
                size={(notification as { iconSize?: string }).iconSize ?? 'md'}
                className={notification.iconClass}
            />

            <div className="fi-no-notification-main">
                {(hasTitle || hasDate || hasBody) && (
                    <div className="fi-no-notification-text">
                        {hasTitle && (
                            <h3
                                className="fi-no-notification-title"
                                {...textProps(notification.title)}
                            />
                        )}
                        {hasDate && (
                            <time className="fi-no-notification-date">
                                {notification.date}
                            </time>
                        )}
                        {hasBody && (
                            <div
                                className="fi-no-notification-body"
                                {...textProps(notification.body)}
                            />
                        )}
                    </div>
                )}
            </div>

            <button
                type="button"
                onClick={onClose}
                aria-label={notification.closeLabel}
                title={notification.closeLabel}
                className="fi-icon-btn fi-no-notification-close-btn"
            >
                <Icon icon={notification.closeIcon} />
            </button>
        </div>
    )
}
