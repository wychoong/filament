<script setup lang="ts">
import type { ColumnGroupCell } from '../../../core/table.ts'
import { isFilled } from '../../../core/text.ts'
import TextContent from '../TextContent.vue'

/**
 * The grouped header row, as `generateColumnGroupsHtml()` renders it, with empty cells for the selection and record
 * action columns.
 */
defineProps<{
    cells: ColumnGroupCell[]
    hasSelection: boolean
    hasRecordActions: boolean
}>()
</script>

<template>
    <tr class="fi-ta-table-head-groups-row">
        <th v-if="hasSelection" />
        <template v-for="(cell, index) in cells" :key="index">
            <TextContent
                v-if="cell.colspan > 1 || isFilled(cell.label)"
                tag="th"
                :colspan="cell.colspan"
                scope="colgroup"
                :class="cell.class ?? undefined"
                :style="cell.style ?? undefined"
                :text="cell.label"
            />
            <th v-else />
        </template>
        <th v-if="hasRecordActions" />
    </tr>
</template>
