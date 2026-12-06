<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { isFilled } from '../../core/text.ts'
import type { NotificationNode } from '../../core/types.ts'
import Icon from './Icon.vue'
import TextContent from './TextContent.vue'

/**
 * The toast is `invisible` in Filament's CSS until shown, and enters and leaves with the same `fi-transition-*`
 * classes the Alpine component uses.
 */
const props = defineProps<{ notification: NotificationNode }>()

const emit = defineEmits<{ remove: [] }>()

const transition = ref<'fi-transition-enter-start' | 'fi-transition-leave-end' | null>(
    'fi-transition-enter-start',
)

let timeout: ReturnType<typeof setTimeout> | null = null
let frame = 0

const close = () => {
    transition.value = 'fi-transition-leave-end'
    setTimeout(() => emit('remove'), 300)
}

const startTimer = () => {
    if (props.notification.duration === 'persistent') {
        return
    }

    timeout = setTimeout(close, props.notification.duration)
}

const stopTimer = () => {
    if (timeout) {
        clearTimeout(timeout)
    }
}

onMounted(() => {
    frame = requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            transition.value = null
        }),
    )
    startTimer()
})

onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    stopTimer()
})
</script>

<template>
    <div
        :role="notification.status === 'danger' ? 'alert' : undefined"
        :class="[notification.class, transition]"
        style="visibility: visible"
        @mouseenter="stopTimer"
        @mouseleave="startTimer"
        @keydown.esc="close"
    >
        <Icon
            :icon="notification.icon"
            :size="(notification as { iconSize?: string }).iconSize ?? 'md'"
            :class="notification.iconClass"
        />

        <div class="fi-no-notification-main">
            <div
                v-if="isFilled(notification.title) || isFilled(notification.date) || isFilled(notification.body)"
                class="fi-no-notification-text"
            >
                <TextContent
                    v-if="isFilled(notification.title)"
                    tag="h3"
                    class="fi-no-notification-title"
                    :text="notification.title"
                />
                <time v-if="isFilled(notification.date)" class="fi-no-notification-date">
                    {{ notification.date }}
                </time>
                <TextContent
                    v-if="isFilled(notification.body)"
                    tag="div"
                    class="fi-no-notification-body"
                    :text="notification.body"
                />
            </div>
        </div>

        <button
            type="button"
            :aria-label="notification.closeLabel"
            :title="notification.closeLabel"
            class="fi-icon-btn fi-no-notification-close-btn"
            @click="close"
        >
            <Icon :icon="notification.closeIcon" />
        </button>
    </div>
</template>
