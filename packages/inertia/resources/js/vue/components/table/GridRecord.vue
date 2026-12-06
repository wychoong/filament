<script setup lang="ts">
import { computed, ref } from 'vue'
import type {
    ColumnsLayoutNode,
    LayoutRecordNode,
} from '../../../core/table-layout.ts'
import { usePage } from '../../context.ts'
import type { SortableItemState } from '../../sortable.ts'
import Action from '../actions/Action.vue'
import Icon from '../Icon.vue'
import VisitLink from '../VisitLink.vue'
import LayoutNodeView from './LayoutNodeView.vue'
import type { ColumnNode } from './types.ts'

/**
 * A record of a table with a columns layout (`generateGridRecordHtml()`): the selection checkbox (or, while
 * reordering, the reorder controls in the `reorder` slot), the layout inside the record's link, action button or
 * `div`, the collapsible layout below it, the record actions, and the button that collapses the collapsible layout.
 */
const props = defineProps<{
    record: LayoutRecordNode
    layout: ColumnsLayoutNode
    columns: Record<string, ColumnNode>
    isSelected: boolean
    isGroupCollapsed: boolean
    isReordering: boolean
    sortable: SortableItemState
}>()

const emit = defineEmits<{ toggleSelected: [] }>()

const page = usePage()
const collapsible = computed(() =>
    props.isReordering ? null : (props.record.collapsible ?? null),
)
const isCollapsed = ref(props.record.collapsible?.isCollapsed ?? true)

const mountRecordAction = () => {
    if (props.record.action) {
        page.mountAction(props.record.action, true)
    }
}
</script>

<template>
    <div
        :ref="sortable.itemRef"
        role="listitem"
        :data-sortable-item="isReordering ? record.key : undefined"
        :class="[
            record.class,
            {
                'fi-sortable-ghost': sortable.isDragging,
                'fi-ta-record-with-content-prefix':
                    isReordering || record.isSelectable,
                'fi-ta-record-with-content-suffix': Boolean(collapsible),
                'fi-ta-record-collapsed': Boolean(collapsible) && isCollapsed,
                'fi-collapsed': isGroupCollapsed,
                'fi-selected': record.isSelectable && isSelected,
            },
        ]"
    >
        <slot v-if="isReordering" name="reorder" />
        <input
            v-else-if="record.isSelectable"
            type="checkbox"
            autocomplete="off"
            :aria-label="record.checkboxLabel"
            :value="record.key"
            class="fi-ta-record-checkbox fi-checkbox-input"
            :checked="isSelected"
            @change="emit('toggleSelected')"
        />

        <div class="fi-ta-record-content-ctn">
            <div>
                <a
                    v-if="record.url && record.shouldOpenUrlInNewTab"
                    :href="record.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="fi-ta-record-content"
                >
                    <LayoutNodeView
                        v-for="(node, index) in record.layout ?? []"
                        :key="index"
                        :node="node"
                        :columns="columns"
                    />
                </a>
                <VisitLink
                    v-else-if="record.url"
                    :href="record.url"
                    class="fi-ta-record-content"
                >
                    <LayoutNodeView
                        v-for="(node, index) in record.layout ?? []"
                        :key="index"
                        :node="node"
                        :columns="columns"
                    />
                </VisitLink>
                <button
                    v-else-if="record.action"
                    type="button"
                    class="fi-ta-record-content"
                    @click="mountRecordAction"
                >
                    <LayoutNodeView
                        v-for="(node, index) in record.layout ?? []"
                        :key="index"
                        :node="node"
                        :columns="columns"
                    />
                </button>
                <div v-else class="fi-ta-record-content">
                    <LayoutNodeView
                        v-for="(node, index) in record.layout ?? []"
                        :key="index"
                        :node="node"
                        :columns="columns"
                    />
                </div>

                <div
                    v-if="collapsible && !isCollapsed"
                    class="fi-ta-record-content fi-collapsible"
                >
                    <LayoutNodeView
                        :node="collapsible.node"
                        :columns="columns"
                    />
                </div>
            </div>

            <div
                v-if="record.actions.length > 0 && !isReordering"
                :class="layout.recordActionsClass"
            >
                <Action
                    v-for="(action, index) in record.actions"
                    :key="action.key ?? index"
                    :node="action"
                />
            </div>
        </div>

        <button
            v-if="collapsible"
            type="button"
            :aria-label="collapsible.label"
            :aria-expanded="!isCollapsed"
            class="fi-ta-record-collapse-btn fi-icon-btn"
            @click="isCollapsed = !isCollapsed"
        >
            <Icon :icon="layout.collapseIcon" />
        </button>
    </div>
</template>
