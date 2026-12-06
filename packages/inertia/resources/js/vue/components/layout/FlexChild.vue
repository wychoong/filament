<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import { useCondition } from '../../context.ts'
import { resolveComponent } from '../../registry.ts'
import Missing from '../Missing.vue'

/** A child of a `Flex`, in its own `div`, hidden (`fi-hidden`) by its client-side visibility condition. */
const props = defineProps<{ node: ComponentNode; isGrowable: boolean }>()

const isVisible = useCondition(() => props.node.visibility)
const component = computed(() => resolveComponent(props.node.type) ?? Missing)
const isAction = computed(
    () => props.node.kind === 'action' || props.node.kind === 'action-group',
)
</script>

<template>
    <div v-if="isAction">
        <component :is="component" :node="node" />
    </div>
    <div v-else :class="{ 'fi-growable': isGrowable, 'fi-hidden': !isVisible }">
        <component :is="component" v-if="isVisible" :node="node" />
    </div>
</template>
