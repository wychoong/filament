<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import { ariaSort } from '../../../core/table-client.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import Tooltip from '../Tooltip.vue'
import type { ColumnNode, TableNode } from './types.ts'

const props = defineProps<{ column: ColumnNode; icons: TableNode['iconKeys'] }>()

const emit = defineEmits<{ sort: [sort: string | null] }>()

const sortIcon = computed(() =>
    props.column.sortDirection === 'asc'
        ? props.icons.sortAsc
        : props.column.sortDirection === 'desc'
          ? props.icons.sortDesc
          : props.icons.sort,
)
</script>

<template>
    <th
        scope="col"
        :aria-sort="ariaSort(column)"
        :class="column.attributes.class ?? undefined"
        :style="column.attributes.style ?? undefined"
    >
        <button v-if="column.isSortable" type="button" class="fi-ta-header-cell-sort-btn" @click="emit('sort', column.nextSort)">
            <Tooltip v-if="isFilled(column.headerTooltip)" :content="column.headerTooltip">
                <template #trigger="{ props: triggerProps }">
                    <TextContent v-bind="triggerProps" class="fi-ta-header-cell-tooltip" :text="column.label" />
                </template>
            </Tooltip>
            <TextContent v-else-if="column.label && typeof column.label === 'object'" :text="column.label" />
            <template v-else>{{ column.label }}</template>
            <Icon :icon="sortIcon" />
        </button>
        <template v-else>
            <Tooltip v-if="isFilled(column.headerTooltip)" :content="column.headerTooltip">
                <template #trigger="{ props: triggerProps }">
                    <TextContent v-bind="triggerProps" class="fi-ta-header-cell-tooltip" :text="column.label" />
                </template>
            </Tooltip>
            <TextContent v-else-if="column.label && typeof column.label === 'object'" :text="column.label" />
            <template v-else>{{ column.label }}</template>
        </template>
    </th>
</template>
