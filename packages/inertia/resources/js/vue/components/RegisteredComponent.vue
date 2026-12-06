<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../core/types.ts'
import { resolveComponent } from '../registry.ts'
import Missing from './Missing.vue'

/**
 * The registered component of a node's view name, or the placeholder when none is registered. Other attributes and
 * listeners are passed to it.
 */
const props = defineProps<{ node: ComponentNode }>()

const component = computed(() => resolveComponent(props.node.type) ?? Missing)
</script>

<template>
    <component :is="component" :node="node" />
</template>
