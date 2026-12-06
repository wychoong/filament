<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import Schema from '../Schema.vue'
import SchemaComponent from '../SchemaComponent.vue'
import EmptyCell from '../table/EmptyCell.vue'
import EntryWrapper from './EntryWrapper.vue'

/** `RepeatableEntry` in its list and table layouts. Each item is the entry's child schema under the item's key. */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <EntryWrapper :node="node">
        <EmptyCell v-if="node.props.layout === 'empty'" :props="node.props.content" />
        <div
            v-else-if="node.props.layout === 'table'"
            :class="node.props.attributes?.class"
            :style="node.props.attributes?.style ?? undefined"
        >
            <table>
                <thead>
                    <tr>
                        <th
                            v-for="(column, index) in node.props.tableColumns"
                            :key="index"
                            scope="col"
                            :class="column.class || undefined"
                            :style="column.width ? { width: column.width } : undefined"
                        >
                            <span v-if="column.isLabelHidden" class="fi-sr-only">{{ column.label }}</span>
                            <template v-else>{{ column.label }}</template>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="key in node.props.itemKeys" :key="key">
                        <td
                            v-for="(component, index) in (node.schemas?.[key]?.components ?? []).slice(0, node.props.tableColumns.length)"
                            :key="component.key ?? index"
                        >
                            <SchemaComponent :node="component" :is-inline="false" />
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        <ul v-else :class="node.props.attributes?.class" :style="node.props.attributes?.style ?? undefined">
            <li v-for="key in node.props.itemKeys" :key="key" class="fi-in-repeatable-item">
                <Schema :schema="node.schemas?.[key]" />
            </li>
        </ul>
    </EntryWrapper>
</template>
