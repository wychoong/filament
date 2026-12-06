<script setup lang="ts">
import type { ComponentNode } from '../../core/types.ts'
import MissingView from './MissingView.vue'

/**
 * Shown for a component whose view name has no registered front-end component. The view name is logged once as a
 * console error; `window.filamentThrowOnMissingComponents` (set in tests) turns it into an error.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <MissingView :view="node.type" />
</template>
