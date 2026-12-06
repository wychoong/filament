<script setup lang="ts">
import { computed } from 'vue'
import type {
    ColumnsLayoutNode,
    LayoutRecordNode,
} from '../../../core/table-layout.ts'
import type { SortableMessages } from '../../sortable.ts'
import {
    SortableItem,
    SortableList,
    type SortableItemState,
} from '../../sortable.ts'
import GridGroupHeader from './GridGroupHeader.vue'
import GridRecord from './GridRecord.vue'
import type { ColumnNode } from './types.ts'

/**
 * The records of a table with a columns layout (`generateGridRecordsHtml()`): a list with the content grid, each
 * group's header before its first record. A group's checkbox is the `groupCheckbox` slot, a record's reorder controls
 * the `reorder` slot.
 */
const props = defineProps<{
    layout: ColumnsLayoutNode
    records: LayoutRecordNode[]
    columns: ColumnNode[]
    selected: string[]
    collapsedGroups: {
        isCollapsed: (title: string | null | undefined) => boolean
        toggle: (title: string | null | undefined) => void
    }
    collapseIcon: string | null
    isGroupsOnly: boolean
    isGroupCollapsible: boolean
    isReordering: boolean
    hasGroupCheckbox: (record: LayoutRecordNode) => boolean
    sortableList: {
        ids: string[]
        isEnabled: boolean
        animationDuration?: number
        getLabel?: (key: string) => string
        messages?: SortableMessages
    }
}>()

const emit = defineEmits<{
    toggleRecord: [key: string]
    reorder: [keys: string[], draggedKey: string]
}>()

defineSlots<{
    groupCheckbox(props: { record: LayoutRecordNode }): unknown
    reorder(props: {
        record: LayoutRecordNode
        index: number
        sortable: SortableItemState
    }): unknown
}>()

const columnsByName = computed(() =>
    Object.fromEntries(props.columns.map((column) => [column.name, column])),
)
</script>

<template>
    <div
        role="list"
        :aria-label="layout.label"
        :class="layout.content.class ?? undefined"
        :style="layout.content.style ?? undefined"
    >
        <SortableList
            :ids="sortableList.ids"
            :is-enabled="sortableList.isEnabled"
            :animation-duration="sortableList.animationDuration ?? null"
            :get-label="sortableList.getLabel"
            :messages="sortableList.messages"
            @reorder="
                (keys: string[], draggedKey: string) =>
                    emit('reorder', keys, draggedKey)
            "
        >
            <template v-for="(record, index) in records" :key="record.key">
                <GridGroupHeader
                    v-if="record.groupHeader"
                    :header="record.groupHeader"
                    :collapse-icon="collapseIcon"
                    :is-collapsed="
                        collapsedGroups.isCollapsed(record.groupTitle)
                    "
                    :has-checkbox="hasGroupCheckbox(record)"
                    @toggle="collapsedGroups.toggle(record.groupTitle)"
                >
                    <slot
                        v-if="hasGroupCheckbox(record)"
                        name="groupCheckbox"
                        :record="record"
                    />
                </GridGroupHeader>
                <SortableItem
                    v-if="!isGroupsOnly"
                    :id="record.key"
                    v-slot="sortable"
                    is-draggable-by-item
                >
                    <GridRecord
                        :sortable="sortable"
                        :record="record"
                        :layout="layout"
                        :columns="columnsByName"
                        :is-selected="selected.includes(record.key)"
                        :is-group-collapsed="
                            isGroupCollapsible &&
                            collapsedGroups.isCollapsed(record.groupTitle)
                        "
                        :is-reordering="isReordering"
                        @toggle-selected="emit('toggleRecord', record.key)"
                    >
                        <template #reorder>
                            <slot
                                name="reorder"
                                :record="record"
                                :index="index"
                                :sortable="sortable"
                            />
                        </template>
                    </GridRecord>
                </SortableItem>
            </template>
        </SortableList>
    </div>
</template>
