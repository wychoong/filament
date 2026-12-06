<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import MissingView from '../MissingView.vue'
import Widget from '../widgets/Widget.vue'
import Table from './Table.vue'
import type { TableNode } from './types.ts'

/**
 * A component embedded with the `Livewire` schema component. A relation manager is sent with its table, rendered
 * with the markup of the relation manager's Blade view; its table's state lives in the query string under the
 * relation manager's prefix, and changing it reloads the page's content. A widget's content is the page's `widgets`
 * prop under its key. Any other embedded component shows the placeholder.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <Widget v-if="node.props.widget" :node="node" />
    <div v-else-if="node.props.table" class="fi-resource-relation-manager">
        <Table :table="node.props.table as TableNode" is-embedded />
    </div>
    <MissingView v-else :view="node.props.component as string" />
</template>
