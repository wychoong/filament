<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../core/types.ts'
import { useCondition } from '../context.ts'
import { resolveComponent } from '../registry.ts'
import Missing from './Missing.vue'

/**
 * A child component rendered without the grid cell around it (as `Flex` and `UnorderedList` render their children),
 * shown or hidden by its client-side visibility condition.
 */
const props = defineProps<{ node: ComponentNode }>()

const isVisible = useCondition(() => props.node.visibility)

const component = computed(() => resolveComponent(props.node.type) ?? Missing)
</script>

<template>
    <component :is="component" v-if="isVisible" :node="node" />
</template>
