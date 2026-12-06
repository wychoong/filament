<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import type { NotificationNode } from '../../../core/types.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'

/**
 * A notification in the database notifications list, with the markup of `Notification::toEmbeddedHtml()` for an
 * inline notification.
 */
defineProps<{ notification: NotificationNode }>()

defineEmits<{ close: [] }>()
</script>

<template>
    <div :class="notification.class" style="visibility: visible">
        <Icon :icon="notification.icon" :class="notification.iconClass" />

        <div class="fi-no-notification-main">
            <div class="fi-no-notification-text">
                <TextContent
                    v-if="isFilled(notification.title)"
                    tag="h3"
                    class="fi-no-notification-title"
                    :text="notification.title"
                />
                <time
                    v-if="isFilled(notification.date)"
                    class="fi-no-notification-date"
                    >{{ notification.date }}</time
                >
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
            @click="$emit('close')"
        >
            <Icon :icon="notification.closeIcon" />
        </button>
    </div>
</template>
