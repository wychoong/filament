// The panel's database notifications (`filament-notifications::database-notifications`) without a framework: loading
// the list and running an operation through the page's `database-notifications` endpoint, and polling at the panel's
// interval (the summary while the slide-over is closed, the whole list while it is open). The React and Vue
// components hold the state these report and render the trigger and the slide-over.
import { requestPageData } from './http.ts'
import type { NotificationNode } from './types.ts'

export type DatabaseNotificationsNode = {
    position: 'topbar' | 'sidebar'
    pollingInterval: number | null
    unreadCount: number
    triggerLabel: string
    label: string
    triggerBadgeClass: string
    unreadBadgeClass: string
    heading: string
    unreadLabel: string
    closeLabel: string
    loadingLabel: string
    markAllAsReadLabel: string
    clearLabel: string
    emptyHeading: string
    emptyDescription: string
    icons: {
        trigger: string | null
        empty: string | null
        close: string | null
    }
}

export type DatabaseNotificationsList = {
    unreadCount: number
    triggerLabel: string
    notifications: Array<NotificationNode & { isUnread: boolean }>
    icons: Record<string, unknown>
}

export type DatabaseNotificationsSummary = Pick<
    DatabaseNotificationsList,
    'unreadCount' | 'triggerLabel'
>

export type DatabaseNotificationsOperation =
    | { operation: 'markAsRead' | 'markAsUnread' | 'remove'; id: string }
    | { operation: 'markAllAsRead' | 'clear' }

export type DatabaseNotificationsRequest = <T>(options: {
    method?: 'GET' | 'POST'
    query?: Record<string, string>
    body?: Record<string, unknown>
}) => Promise<T>

const requestEndpoint: DatabaseNotificationsRequest = (options) =>
    requestPageData('database-notifications', options)

/**
 * Loads the list (optionally running an operation first, answered with the new list) and polls. `isOpen()` says
 * whether the slide-over is open when a poll is due.
 */
export function createDatabaseNotifications({
    pollingInterval,
    isOpen,
    onList,
    onSummary,
    request = requestEndpoint,
}: {
    pollingInterval: number | null
    isOpen: () => boolean
    onList: (list: DatabaseNotificationsList) => void
    onSummary: (summary: DatabaseNotificationsSummary) => void
    request?: DatabaseNotificationsRequest
}): {
    load: (operation?: DatabaseNotificationsOperation) => Promise<void>
    destroy: () => void
} {
    const load = async (operation?: DatabaseNotificationsOperation) => {
        const list = await request<DatabaseNotificationsList>(
            operation ? { method: 'POST', body: operation } : {},
        )

        onList(list)
        onSummary({
            unreadCount: list.unreadCount,
            triggerLabel: list.triggerLabel,
        })
    }

    const interval = pollingInterval
        ? setInterval(() => {
              if (isOpen()) {
                  void load()

                  return
              }

              void request<DatabaseNotificationsSummary>({
                  query: { _summary: '1' },
              }).then(onSummary)
          }, pollingInterval)
        : null

    return {
        load,
        destroy: () => {
            if (interval !== null) {
                clearInterval(interval)
            }
        },
    }
}

/**
 * Whether the slide-over shows notifications rather than its empty state: while the list is loading, it is assumed
 * to have some.
 */
export function hasDatabaseNotifications(
    list: DatabaseNotificationsList | null,
): boolean {
    return (list?.notifications.length ?? 1) > 0
}
