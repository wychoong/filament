<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Tooltip from '../Tooltip.vue'

/**
 * `Image::toEmbeddedHtml()`, with its tooltip.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <Tooltip v-if="isFilled(node.props.tooltip)" :content="node.props.tooltip">
        <template #trigger="{ props: triggerProps }">
            <img
                v-bind="triggerProps ?? {}"
                :alt="node.props.alt ?? ''"
                :src="node.props.url"
                :class="node.props.class"
                :style="node.props.style ?? undefined"
            />
        </template>
    </Tooltip>
    <img
        v-else
        :alt="node.props.alt ?? ''"
        :src="node.props.url"
        :class="node.props.class"
        :style="node.props.style ?? undefined"
    />
</template>
