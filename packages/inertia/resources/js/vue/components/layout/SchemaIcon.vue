<script setup lang="ts">
import { computed } from 'vue'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Icon from '../Icon.vue'
import Tooltip from '../Tooltip.vue'

/**
 * A schema icon (such as a field's hint icon), as `Icon::toEmbeddedHtml()` renders it, with its tooltip.
 */
const props = defineProps<{ node: ComponentNode }>()

const label = computed(() =>
    isFilled(props.node.props.ariaLabel)
        ? props.node.props.ariaLabel
        : props.node.props.tooltip,
)
</script>

<template>
    <Tooltip :content="node.props.tooltip">
        <template #trigger="{ props: triggerProps }">
            <Icon
                v-bind="triggerProps"
                :icon="node.props.icon"
                :size="node.props.size"
                :class="node.props.class"
                :style="node.props.style ?? undefined"
                aria-hidden="true"
            />
        </template>
    </Tooltip>
    <span
        v-if="isFilled(label)"
        role="img"
        class="fi-sr-only"
        :aria-label="plainText(label)"
    />
</template>
