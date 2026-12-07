<script setup lang="ts">
import { Dialog, DialogContent } from '@ui-sdk/vue/dialog'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
    createDatabaseNotifications,
    type DatabaseNotificationsList,
    type DatabaseNotificationsNode,
    type DatabaseNotificationsSummary,
    hasDatabaseNotifications,
} from '../../../core/database-notifications.ts'
import type { IconDefinition } from '../../../core/types.ts'
import { usePage } from '../../context.ts'
import Icon from '../Icon.vue'
import InlineNotification from './InlineNotification.vue'

/**
 * The panel's database notifications (`filament-notifications::database-notifications`): a trigger with the unread
 * count, kept current by polling the page's `database-notifications` endpoint at the panel's interval, and a
 * slide-over listing the notifications, with "Mark all as read", "Clear" and a close button per notification. Each
 * request answers with the list as data (`core/database-notifications.ts`).
 */
const props = defineProps<{ notifications: DatabaseNotificationsNode }>()

const page = usePage()
const summary = ref<DatabaseNotificationsSummary>({
    unreadCount: props.notifications.unreadCount,
    triggerLabel: props.notifications.triggerLabel,
})
const list = ref<DatabaseNotificationsList | null>(null)
const isOpen = ref(false)

let client: ReturnType<typeof createDatabaseNotifications> | null = null

watch(
    () => props.notifications.pollingInterval,
    (pollingInterval) => {
        client?.destroy()
        client = createDatabaseNotifications({
            pollingInterval,
            isOpen: () => isOpen.value,
            onList: (nextList) => {
                // The notifications' icons come with the list.
                page.addIcons(nextList.icons as Record<string, IconDefinition>)
                list.value = nextList
            },
            onSummary: (nextSummary) => {
                summary.value = nextSummary
            },
        })
    },
    { immediate: true },
)

watch(
    () =>
        [
            props.notifications.unreadCount,
            props.notifications.triggerLabel,
        ] as const,
    ([unreadCount, triggerLabel]) => {
        summary.value = { unreadCount, triggerLabel }
    },
)

onBeforeUnmount(() => client?.destroy())

const load = (operation?: Parameters<NonNullable<typeof client>['load']>[0]) =>
    void client?.load(operation)

const open = () => {
    isOpen.value = true
    load()
}

const hasNotifications = computed(() => hasDatabaseNotifications(list.value))

const onWindowContainerClick = (event: MouseEvent) => {
    if (event.target === event.currentTarget) {
        isOpen.value = false
    }
}
</script>

<template>
    <div class="fi-no-database">
        <!-- A row in the sidebar's footer, with a label and the count (`sidebar.database-notifications-trigger`). -->
        <button
            v-if="notifications.position === 'sidebar'"
            type="button"
            class="fi-sidebar-database-notifications-btn"
            @click="open"
        >
            <Icon :icon="notifications.icons.trigger" size="lg" />

            <span class="fi-sidebar-database-notifications-btn-label">{{
                notifications.label
            }}</span>

            <span
                v-if="summary.unreadCount > 0"
                class="fi-sidebar-database-notifications-btn-badge-ctn"
            >
                <span :class="notifications.triggerBadgeClass">{{
                    summary.unreadCount
                }}</span>
            </span>
        </button>

        <!-- An icon button in the top bar, with the count in its corner (`topbar.database-notifications-trigger`). -->
        <button
            v-else
            type="button"
            class="fi-icon-btn fi-size-md fi-color-gray fi-topbar-database-notifications-btn"
            :title="summary.triggerLabel"
            :aria-label="summary.triggerLabel"
            @click="open"
        >
            <Icon :icon="notifications.icons.trigger" size="lg" />

            <div v-if="summary.unreadCount > 0" class="fi-icon-btn-badge-ctn">
                <span :class="notifications.triggerBadgeClass">{{
                    summary.unreadCount
                }}</span>
            </div>
        </button>

        <Dialog
            v-if="isOpen"
            :open="true"
            :modal="true"
            @open-change="(nextOpen: boolean) => (isOpen = nextOpen)"
        >
            <DialogContent
                initial-focus="content"
                :class="[
                    'fi-modal fi-modal-open fi-modal-slide-over fi-modal-slide-over-from-end fi-no-database',
                    { 'fi-modal-has-sticky-header': hasNotifications },
                ]"
                data-fi-modal-id="database-notifications"
            >
                <div aria-hidden="true" class="fi-modal-close-overlay" />

                <div
                    class="fi-modal-window-ctn fi-clickable"
                    @click="onWindowContainerClick"
                >
                    <div
                        tabindex="-1"
                        aria-labelledby="database-notifications.heading"
                        :class="[
                            'fi-modal-window fi-width-md fi-modal-window-has-close-btn fi-modal-window-has-content',
                            {
                                'fi-align-center': !hasNotifications,
                                'fi-modal-window-has-icon': !hasNotifications,
                            },
                        ]"
                    >
                        <div class="fi-modal-header">
                            <button
                                type="button"
                                class="fi-icon-btn fi-size-lg fi-color-gray fi-modal-close-btn"
                                :aria-label="notifications.closeLabel"
                                :title="notifications.closeLabel"
                                @click="isOpen = false"
                            >
                                <Icon
                                    :icon="notifications.icons.close"
                                    size="lg"
                                />
                            </button>

                            <div v-if="hasNotifications">
                                <h2
                                    id="database-notifications.heading"
                                    class="fi-modal-heading"
                                >
                                    {{ notifications.heading }}
                                    <span
                                        v-if="summary.unreadCount > 0"
                                        :class="notifications.unreadBadgeClass"
                                    >
                                        {{ summary.unreadCount }}
                                    </span>
                                </h2>

                                <div class="fi-ac">
                                    <button
                                        v-if="summary.unreadCount > 0"
                                        type="button"
                                        class="fi-link fi-size-sm fi-color-primary fi-ac-link-action"
                                        @click="
                                            load({ operation: 'markAllAsRead' })
                                        "
                                    >
                                        {{ notifications.markAllAsReadLabel }}
                                    </button>
                                    <button
                                        type="button"
                                        class="fi-link fi-size-sm fi-color-danger fi-ac-link-action"
                                        @click="load({ operation: 'clear' })"
                                    >
                                        {{ notifications.clearLabel }}
                                    </button>
                                </div>
                            </div>
                            <template v-else>
                                <div class="fi-modal-icon-ctn">
                                    <Icon
                                        :icon="notifications.icons.empty"
                                        size="lg"
                                        class="fi-modal-icon fi-color-gray"
                                    />
                                </div>
                                <div>
                                    <h2
                                        id="database-notifications.heading"
                                        class="fi-modal-heading"
                                    >
                                        {{ notifications.emptyHeading }}
                                    </h2>
                                    <p class="fi-modal-description">
                                        {{ notifications.emptyDescription }}
                                    </p>
                                </div>
                            </template>
                        </div>

                        <div v-if="hasNotifications" class="fi-modal-content">
                            <div
                                v-if="list"
                                :aria-label="notifications.heading"
                                role="list"
                                class="fi-no-notifications"
                            >
                                <div
                                    v-for="notification in list.notifications"
                                    :key="notification.id"
                                    role="listitem"
                                    :class="
                                        notification.isUnread
                                            ? 'fi-no-notification-unread-ctn'
                                            : 'fi-no-notification-read-ctn'
                                    "
                                >
                                    <span
                                        v-if="notification.isUnread"
                                        class="fi-sr-only"
                                    >
                                        {{ notifications.unreadLabel }}
                                    </span>

                                    <InlineNotification
                                        :notification="notification"
                                        @close="
                                            load({
                                                operation: 'remove',
                                                id: notification.id,
                                            })
                                        "
                                    />
                                </div>
                            </div>
                            <div
                                v-else
                                role="status"
                                aria-busy="true"
                                class="fi-no-notifications-loading-ctn"
                            >
                                <span class="fi-sr-only">{{
                                    notifications.loadingLabel
                                }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    </div>
</template>
