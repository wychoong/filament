<script setup lang="ts">
import { computed, mergeProps } from 'vue'
import Tooltip from '../Tooltip.vue'
import { useCopyable } from './use-copyable.ts'

/**
 * A colour swatch, named as an image for assistive technology unless it is copyable, where the copy behaviour gives
 * it button semantics on its own (`filamentCopyable`).
 */
const props = defineProps<{ item: Record<string, any>; isInteractive: boolean }>()

const isStandalone = computed(() => Boolean(props.item.copyable) && !props.isInteractive)
const { feedback, triggerAttributes } = useCopyable(() => props.item.copyable, isStandalone)
const name = computed(() =>
    props.item.ariaLabel !== undefined ? props.item.ariaLabel : props.item.copyable ? null : props.item.color,
)
</script>

<template>
    <Tooltip
        :content="feedback ?? item.tooltip"
        :is-always-mounted="Boolean(item.copyable)"
        :open="feedback !== null ? true : undefined"
    >
        <template #trigger="{ props: triggerProps }">
            <div
                v-bind="mergeProps(triggerAttributes(), triggerProps)"
                :class="item.attributes?.class"
                :style="item.attributes?.style ?? undefined"
                :role="name ? 'img' : undefined"
                :aria-label="name ? name : undefined"
            />
        </template>
    </Tooltip>
</template>
