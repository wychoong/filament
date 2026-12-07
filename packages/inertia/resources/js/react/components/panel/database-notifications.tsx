import { Dialog, DialogContent } from '@ui-sdk/react/dialog'
import { useEffect, useRef, useState } from 'react'
import {
    createDatabaseNotifications,
    type DatabaseNotificationsList,
    type DatabaseNotificationsNode,
    type DatabaseNotificationsSummary,
    hasDatabaseNotifications,
} from '../../../core/database-notifications.ts'
import type { NotificationNode } from '../../../core/types.ts'
import { PageContext, usePage } from '../../context.tsx'
import { classNames, isFilled, textProps } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'

/**
 * The panel's database notifications (`filament-notifications::database-notifications`): a trigger with the unread
 * count, kept current by polling the page's `database-notifications` endpoint at the panel's interval, and a
 * slide-over listing the notifications, with "Mark all as read", "Clear" and a close button per notification. Each
 * request answers with the list as data.
 */
export function DatabaseNotifications({
    notifications: config,
}: {
    notifications: DatabaseNotificationsNode
}) {
    const page = usePage()
    const [summary, setSummary] = useState<DatabaseNotificationsSummary>({
        unreadCount: config.unreadCount,
        triggerLabel: config.triggerLabel,
    })
    const [list, setList] = useState<DatabaseNotificationsList | null>(null)
    const [isOpen, setIsOpen] = useState(false)

    const isOpenRef = useRef(isOpen)
    isOpenRef.current = isOpen

    const [client, setClient] = useState<ReturnType<
        typeof createDatabaseNotifications
    > | null>(null)

    useEffect(() => {
        const nextClient = createDatabaseNotifications({
            pollingInterval: config.pollingInterval,
            isOpen: () => isOpenRef.current,
            onList: setList,
            onSummary: setSummary,
        })

        setClient(nextClient)

        return () => nextClient.destroy()
    }, [config.pollingInterval])

    const load: NonNullable<typeof client>['load'] = (operation) =>
        client?.load(operation) ?? Promise.resolve()

    useEffect(() => {
        setSummary({
            unreadCount: config.unreadCount,
            triggerLabel: config.triggerLabel,
        })
    }, [config.unreadCount, config.triggerLabel])

    const open = () => {
        setIsOpen(true)
        void load()
    }

    const hasNotifications = hasDatabaseNotifications(list)

    return (
        <div className="fi-no-database">
            {config.position === 'sidebar' ? (
                // A row in the sidebar's footer, with a label and the count (`sidebar.database-notifications-trigger`).
                <button
                    type="button"
                    className="fi-sidebar-database-notifications-btn"
                    onClick={open}
                >
                    <Icon icon={config.icons.trigger} size="lg" />

                    <span className="fi-sidebar-database-notifications-btn-label">
                        {config.label}
                    </span>

                    {summary.unreadCount > 0 && (
                        <span className="fi-sidebar-database-notifications-btn-badge-ctn">
                            <span className={config.triggerBadgeClass}>
                                {summary.unreadCount}
                            </span>
                        </span>
                    )}
                </button>
            ) : (
                // An icon button in the top bar, with the count in its corner (`topbar.database-notifications-trigger`).
                <button
                    type="button"
                    className="fi-icon-btn fi-size-md fi-color-gray fi-topbar-database-notifications-btn"
                    title={summary.triggerLabel}
                    aria-label={summary.triggerLabel}
                    onClick={open}
                >
                    <Icon icon={config.icons.trigger} size="lg" />

                    {summary.unreadCount > 0 && (
                        <div className="fi-icon-btn-badge-ctn">
                            <span className={config.triggerBadgeClass}>
                                {summary.unreadCount}
                            </span>
                        </div>
                    )}
                </button>
            )}

            {isOpen && (
                <PageContext.Provider
                    value={{
                        ...page,
                        icons: {
                            ...page.icons,
                            ...((list?.icons ?? {}) as typeof page.icons),
                        },
                    }}
                >
                    <Dialog
                        open
                        modal
                        onOpenChange={(open: boolean) => setIsOpen(open)}
                    >
                        <DialogContent
                            initialFocus="content"
                            className={classNames(
                                'fi-modal fi-modal-open fi-modal-slide-over fi-modal-slide-over-from-end fi-no-database',
                                {
                                    'fi-modal-has-sticky-header':
                                        hasNotifications,
                                },
                            )}
                            data-fi-modal-id="database-notifications"
                        >
                            <div
                                aria-hidden="true"
                                className="fi-modal-close-overlay"
                            />

                            <div
                                className="fi-modal-window-ctn fi-clickable"
                                onClick={(event) => {
                                    if (event.target === event.currentTarget) {
                                        setIsOpen(false)
                                    }
                                }}
                            >
                                <div
                                    tabIndex={-1}
                                    aria-labelledby="database-notifications.heading"
                                    className={classNames(
                                        'fi-modal-window fi-width-md fi-modal-window-has-close-btn fi-modal-window-has-content',
                                        {
                                            'fi-align-center':
                                                !hasNotifications,
                                            'fi-modal-window-has-icon':
                                                !hasNotifications,
                                        },
                                    )}
                                >
                                    <div className="fi-modal-header">
                                        <button
                                            type="button"
                                            className="fi-icon-btn fi-size-lg fi-color-gray fi-modal-close-btn"
                                            aria-label={config.closeLabel}
                                            title={config.closeLabel}
                                            onClick={() => setIsOpen(false)}
                                        >
                                            <Icon
                                                icon={config.icons.close}
                                                size="lg"
                                            />
                                        </button>

                                        {hasNotifications ? (
                                            <div>
                                                <h2
                                                    id="database-notifications.heading"
                                                    className="fi-modal-heading"
                                                >
                                                    {config.heading}{' '}
                                                    {summary.unreadCount >
                                                        0 && (
                                                        <span
                                                            className={
                                                                config.unreadBadgeClass
                                                            }
                                                        >
                                                            {
                                                                summary.unreadCount
                                                            }
                                                        </span>
                                                    )}
                                                </h2>

                                                <div className="fi-ac">
                                                    {summary.unreadCount >
                                                        0 && (
                                                        <button
                                                            type="button"
                                                            className="fi-link fi-size-sm fi-color-primary fi-ac-link-action"
                                                            onClick={() =>
                                                                void load({
                                                                    operation:
                                                                        'markAllAsRead',
                                                                })
                                                            }
                                                        >
                                                            {
                                                                config.markAllAsReadLabel
                                                            }
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="fi-link fi-size-sm fi-color-danger fi-ac-link-action"
                                                        onClick={() =>
                                                            void load({
                                                                operation:
                                                                    'clear',
                                                            })
                                                        }
                                                    >
                                                        {config.clearLabel}
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="fi-modal-icon-ctn">
                                                    <Icon
                                                        icon={
                                                            config.icons.empty
                                                        }
                                                        size="lg"
                                                        className="fi-modal-icon fi-color-gray"
                                                    />
                                                </div>
                                                <div>
                                                    <h2
                                                        id="database-notifications.heading"
                                                        className="fi-modal-heading"
                                                    >
                                                        {config.emptyHeading}
                                                    </h2>
                                                    <p className="fi-modal-description">
                                                        {
                                                            config.emptyDescription
                                                        }
                                                    </p>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    {hasNotifications && (
                                        <div className="fi-modal-content">
                                            {list ? (
                                                <div
                                                    aria-label={config.heading}
                                                    role="list"
                                                    className="fi-no-notifications"
                                                >
                                                    {list.notifications.map(
                                                        (notification) => (
                                                            <div
                                                                key={
                                                                    notification.id
                                                                }
                                                                role="listitem"
                                                                className={
                                                                    notification.isUnread
                                                                        ? 'fi-no-notification-unread-ctn'
                                                                        : 'fi-no-notification-read-ctn'
                                                                }
                                                            >
                                                                {notification.isUnread && (
                                                                    <span className="fi-sr-only">
                                                                        {
                                                                            config.unreadLabel
                                                                        }
                                                                    </span>
                                                                )}

                                                                <InlineNotification
                                                                    notification={
                                                                        notification
                                                                    }
                                                                    onClose={() =>
                                                                        void load(
                                                                            {
                                                                                operation:
                                                                                    'remove',
                                                                                id: notification.id,
                                                                            },
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            ) : (
                                                <div
                                                    role="status"
                                                    aria-busy="true"
                                                    className="fi-no-notifications-loading-ctn"
                                                >
                                                    <span className="fi-sr-only">
                                                        {config.loadingLabel}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </DialogContent>
                    </Dialog>
                </PageContext.Provider>
            )}
        </div>
    )
}

/**
 * A notification in the list, with the markup of `Notification::toEmbeddedHtml()` for an inline notification.
 */
function InlineNotification({
    notification,
    onClose,
}: {
    notification: NotificationNode
    onClose: () => void
}) {
    return (
        <div className={notification.class} style={{ visibility: 'visible' }}>
            <Icon icon={notification.icon} className={notification.iconClass} />

            <div className="fi-no-notification-main">
                <div className="fi-no-notification-text">
                    {isFilled(notification.title) && (
                        <h3
                            className="fi-no-notification-title"
                            {...textProps(notification.title)}
                        />
                    )}
                    {isFilled(notification.date) && (
                        <time className="fi-no-notification-date">
                            {notification.date}
                        </time>
                    )}
                    {isFilled(notification.body) && (
                        <div
                            className="fi-no-notification-body"
                            {...textProps(notification.body)}
                        />
                    )}
                </div>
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
