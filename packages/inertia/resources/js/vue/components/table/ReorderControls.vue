<script setup lang="ts">
import { computed } from 'vue'
import {
    type ReorderableRecord,
    type ReorderingNode,
    reorderPositionLabel,
} from '../../../core/table-reordering.ts'
import type { SortableItemState } from '../../sortable.ts'
import Icon from '../Icon.vue'

/**
 * A record's reorder controls (`generateRecordReorderControlsHtml()`): the handle and the record's position for screen
 * readers. Focused, the handle picks the record up with Space or Enter, the arrow keys move it and Space or Enter drops
 * it (Escape puts it back). A pointer drags the record by any part of its row or card.
 */
const props = defineProps<{
    reordering: ReorderingNode
    record: ReorderableRecord
    position: number
    count: number
    sortable: SortableItemState
}>()

const descriptionId = computed(() => `fi-ta-reorder-${props.record.key}`)
const instructionsId = computed(() => {
    const id = props.sortable.handleAttributes['aria-describedby']

    return typeof id === 'string' ? id : undefined
})
</script>

<template>
    <button
        :ref="sortable.handleRef"
        type="button"
        class="fi-ta-reorder-handle fi-icon-btn"
        v-bind="sortable.handleAttributes"
        :aria-labelledby="descriptionId"
        :aria-describedby="instructionsId"
        @click.stop
    >
        <Icon :icon="reordering.handleIcon" />
    </button>

    <span :id="descriptionId" class="fi-sr-only">{{
        reorderPositionLabel(reordering, record, position, count)
    }}</span>
</template>
