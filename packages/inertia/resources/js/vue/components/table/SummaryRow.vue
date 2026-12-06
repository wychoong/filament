<script setup lang="ts">
import type { SummaryRowNode } from '../../../core/table.ts'
import Summarizer from './Summarizer.vue'

/**
 * A summary row (`generateSummaryRowHtml()`), with empty cells for the selection and record action columns.
 */
defineProps<{
    row: SummaryRowNode
    hasSelection: boolean
    hasRecordActions: boolean
}>()
</script>

<template>
    <tr :class="row.class">
        <td v-if="hasSelection" />
        <component
            :is="cell.tag"
            v-for="(cell, index) in row.cells"
            :key="index"
            :scope="cell.heading !== null ? 'row' : undefined"
            :colspan="cell.colspan > 1 ? cell.colspan : undefined"
            :class="cell.class"
        >
            {{ cell.heading }}
            <Summarizer
                v-for="(summarizer, summarizerIndex) in cell.summarizers"
                :key="summarizerIndex"
                :summarizer="summarizer"
            />
        </component>
        <td v-if="hasRecordActions" />
    </tr>
</template>
