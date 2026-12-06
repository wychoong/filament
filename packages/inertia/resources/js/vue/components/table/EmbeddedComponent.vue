<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import MissingView from '../MissingView.vue'
import Table from './Table.vue'
import type { TableNode } from './types.ts'

/**
 * A component embedded with the `Livewire` schema component. A relation manager is sent with its table, rendered
 * with the markup of the relation manager's Blade view; its table's state lives in the query string under the
 * relation manager's prefix, and changing it reloads the page's content. Widgets and other embedded components show
 * the placeholder in the Vue front end for now.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <MissingView v-if="node.props.widget" :view="`widget: ${node.props.widget}`" />
    <div v-else-if="node.props.table" class="fi-resource-relation-manager">
        <Table :table="node.props.table as TableNode" is-embedded />
    </div>
    <MissingView v-else :view="node.props.component as string" />
</template>
