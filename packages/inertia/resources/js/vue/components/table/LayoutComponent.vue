<script setup lang="ts">
import type { ComponentNode, HtmlAttributes } from '../../../core/types.ts'

/**
 * The element of a columns layout component (`Split`, `Stack`, `Panel`, `Grid`), as their `toEmbeddedHtml()` renders
 * it, registered under their class names: their own element (`fi-ta-split`, `fi-ta-stack`, `fi-ta-panel`, `fi-ta-grid`
 * with the classes computed on the server) around their components (the default slot).
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <div
        :class="(node.props.attributes as HtmlAttributes).class ?? undefined"
        :style="(node.props.attributes as HtmlAttributes).style ?? undefined"
    >
        <slot />
    </div>
</template>
