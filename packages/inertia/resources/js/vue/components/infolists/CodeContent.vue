<script setup lang="ts">
import { computed, mergeProps } from 'vue'
import Tooltip from '../Tooltip.vue'
import { useCopyable } from '../table/use-copyable.ts'

/** A code entry's content: the HTML Phiki highlighted on the server, copyable. */
const props = defineProps<{ content: Record<string, any>; isInteractive: boolean }>()

const isStandalone = computed(() => Boolean(props.content.copyable) && !props.isInteractive)
const { feedback, triggerAttributes } = useCopyable(() => props.content.copyable, isStandalone)
</script>

<template>
    <Tooltip
        :content="feedback ?? content.tooltip"
        :is-always-mounted="Boolean(content.copyable)"
        :open="feedback !== null ? true : undefined"
    >
        <template #trigger="{ props: triggerProps }">
            <div
                v-bind="mergeProps(triggerAttributes(), triggerProps)"
                :class="content.attributes?.class"
                :style="content.attributes?.style ?? undefined"
                v-html="content.html"
            />
        </template>
    </Tooltip>
</template>
