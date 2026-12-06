<script setup lang="ts">
import { ref, watch } from 'vue'
import type { NotificationNode } from '../../core/types.ts'
import NotificationToast from './NotificationToast.vue'

/**
 * Toast notifications, with the markup of `Notification::toEmbeddedHtml()` inside the `fi-no` container of the
 * notifications Livewire component.
 */
const props = defineProps<{ notifications: NotificationNode[] }>()

const visible = ref<NotificationNode[]>([])

watch(
    () => props.notifications,
    (notifications) => {
        if (!notifications?.length) {
            return
        }

        visible.value = [
            ...visible.value,
            ...notifications.filter(
                (notification) => !visible.value.some((existing) => existing.id === notification.id),
            ),
        ]
    },
    { immediate: true },
)

const close = (id: string) => {
    visible.value = visible.value.filter((notification) => notification.id !== id)
}
</script>

<template>
    <div data-filament-notifications="mounted">
        <div class="fi-no fi-align-right fi-vertical-align-start" role="status" aria-atomic="false">
            <NotificationToast
                v-for="notification in visible"
                :key="notification.id"
                :notification="notification"
                @remove="close(notification.id)"
            />
        </div>
    </div>
</template>
