<script setup lang="ts">
import { computed } from 'vue'
import { usePage } from '../../context.ts'
import { resolveComponent } from '../../registry.ts'
import MissingView from '../MissingView.vue'
import VisitLink from '../VisitLink.vue'
import type { CellNode, ColumnNode } from './types.ts'

/**
 * A cell, as `Column::renderInTableCell()` renders it: the column's component (looked up by the column's view name,
 * or the "not available" placeholder) inside a link to the column's or record's URL, a button that mounts the
 * column's or record's action, or a `div`.
 */
const props = defineProps<{ cell: CellNode; column: ColumnNode }>()

const page = usePage()
const component = computed(() => resolveComponent(props.column.type))
const isInteractive = computed(() => Boolean(props.cell.url || props.cell.action))
const node = computed(() => ({
    type: props.column.type,
    kind: 'column',
    key: props.column.name,
    statePath: null,
    visibility: null,
    props: props.cell.props,
    schemas: {},
}))
const classes = computed(() => ['fi-ta-col', { 'fi-ta-col-has-column-url': props.cell.hasColumnUrl }])

const mountAction = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()

    // Whether it has a modal is not known here: the server runs it when it has none.
    if (props.cell.action) {
        page.mountAction(props.cell.action, true)
    }
}
</script>

<template>
    <a v-if="cell.url && cell.shouldOpenUrlInNewTab" :href="cell.url" target="_blank" rel="noopener noreferrer" :class="classes">
        <component :is="component" v-if="component" :node="node" :column="column" :cell="cell" :is-interactive="isInteractive" />
        <MissingView v-else :view="column.type" />
    </a>
    <VisitLink v-else-if="cell.url" :href="cell.url" :class="classes">
        <component :is="component" v-if="component" :node="node" :column="column" :cell="cell" :is-interactive="isInteractive" />
        <MissingView v-else :view="column.type" />
    </VisitLink>
    <button v-else-if="cell.action" type="button" :class="classes" @click="mountAction">
        <component :is="component" v-if="component" :node="node" :column="column" :cell="cell" :is-interactive="isInteractive" />
        <MissingView v-else :view="column.type" />
    </button>
    <div v-else :class="classes">
        <component :is="component" v-if="component" :node="node" :column="column" :cell="cell" :is-interactive="isInteractive" />
        <MissingView v-else :view="column.type" />
    </div>
</template>
