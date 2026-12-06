<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'

/**
 * A render hook's output, which the server sends as HTML (only for hooks that are registered).
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <div
        v-if="(node.props.html as string | null)?.trim()"
        v-html="node.props.html"
    />
</template>
