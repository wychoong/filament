<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import ColorSwatch from './ColorSwatch.vue'
import EmptyCell from './EmptyCell.vue'

/** A `ColorColumn` cell (and a colour entry's content) with the markup of `ColorColumn::toEmbeddedHtml()`. */
const props = defineProps<{ node: ComponentNode; isInteractive?: boolean }>()

const p = computed(() => props.node.props as Record<string, any>)
</script>

<template>
    <EmptyCell v-if="p.isEmpty" :props="p as any" />
    <div v-else :class="p.attributes?.class" :style="p.attributes?.style ?? undefined">
        <ColorSwatch v-for="(item, index) in p.items" :key="index" :item="item" :is-interactive="Boolean(isInteractive)" />
    </div>
</template>
