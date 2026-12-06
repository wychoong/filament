<script setup lang="ts">
import { computed } from 'vue'
import type { LayoutNode } from '../../../core/table-layout.ts'
import { resolveComponent } from '../../registry.ts'
import MissingView from '../MissingView.vue'
import Cell from './Cell.vue'
import type { ColumnNode } from './types.ts'

defineOptions({ name: 'LayoutNodeView' })

/**
 * A node of a record's columns layout: a layout component, looked up by its type (a `View` layout component shows the
 * "not available" placeholder until a component is registered under its view), or a column's cell, each inside the
 * element that places it in its parent, as `renderInLayout()` does.
 */
const props = defineProps<{
    node: LayoutNode
    columns: Record<string, ColumnNode>
}>()

const layoutType = computed(() =>
    props.node.kind === 'layout' ? resolveComponent(props.node.type) : null,
)
const layoutNode = computed(() =>
    props.node.kind === 'layout'
        ? {
              type: props.node.type,
              kind: 'layout',
              key: null,
              statePath: null,
              visibility: null,
              props: { attributes: props.node.attributes },
              schemas: {},
          }
        : null,
)
</script>

<template>
    <template v-if="node.kind === 'column'">
        <Cell
            v-if="columns[node.name]"
            :cell="node.cell"
            :column="columns[node.name]"
            :class="node.wrapper?.class ?? undefined"
            :style="node.wrapper?.style ?? undefined"
        />
    </template>
    <div
        v-else-if="node.wrapper"
        :class="node.wrapper.class ?? undefined"
        :style="node.wrapper.style ?? undefined"
    >
        <component :is="layoutType" v-if="layoutType" :node="layoutNode">
            <LayoutNodeView
                v-for="(child, index) in node.components"
                :key="index"
                :node="child"
                :columns="columns"
            />
        </component>
        <MissingView v-else :view="node.type" />
    </div>
    <template v-else>
        <component :is="layoutType" v-if="layoutType" :node="layoutNode">
            <LayoutNodeView
                v-for="(child, index) in node.components"
                :key="index"
                :node="child"
                :columns="columns"
            />
        </component>
        <MissingView v-else :view="node.type" />
    </template>
</template>
