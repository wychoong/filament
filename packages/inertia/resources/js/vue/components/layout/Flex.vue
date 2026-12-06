<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import FlexChild from './FlexChild.vue'

/**
 * `Flex::toEmbeddedHtml()`: the children side by side from a breakpoint, each in its own `div` (no grid cells),
 * growing when `grow()`.
 */
const props = defineProps<{ node: ComponentNode }>()

const children = computed(() => props.node.schemas?.default?.components ?? [])
const growable = computed<boolean[]>(() => props.node.props.growable ?? [])
</script>

<template>
    <div
        :class="[
            'fi-sc-flex',
            { 'fi-dense': node.props.isDense },
            `fi-from-${node.props.fromBreakpoint ?? 'default'}`,
            node.props.verticalAlignment
                ? `fi-vertical-align-${node.props.verticalAlignment}`
                : null,
            node.props.alignment ? `fi-align-${node.props.alignment}` : null,
        ]"
    >
        <FlexChild
            v-for="(child, index) in children"
            :key="child.key ?? `${child.type}-${index}`"
            :node="child"
            :is-growable="growable[index] ?? true"
        />
    </div>
</template>
