<script setup lang="ts">
import type { ActionNode } from '../../../core/actions.ts'
import type { ItemNode } from '../../../core/items.ts'
import { type SortableItemState, withoutTabStop } from '../../sortable.ts'
import Action from '../actions/Action.vue'

/**
 * An item's start actions: the reorder handle (the reorder action's own button, given the sortable handle's ref and
 * attributes, so focus lands on it), and move up / move down (visually hidden unless `reorderableWithButtons()`), each
 * in a `tag` element that keeps its clicks from toggling the item.
 */
defineProps<{
    item: ItemNode
    sortable: SortableItemState
    reorderAction: ActionNode | null
    isReorderableWithButtons: boolean
    tag: 'li' | 'div'
}>()
</script>

<template>
    <component :is="tag" v-if="reorderAction" @click.stop>
        <Action
            :ref="sortable.handleRef"
            v-bind="withoutTabStop(sortable.handleAttributes)"
            :node="reorderAction"
            :click-handler="() => {}"
        />
    </component>
    <component
        :is="tag"
        v-if="item.moveUpAction"
        :class="isReorderableWithButtons ? undefined : 'fi-sr-only'"
        @click.stop
    >
        <Action :node="item.moveUpAction" />
    </component>
    <component
        :is="tag"
        v-if="item.moveDownAction"
        :class="isReorderableWithButtons ? undefined : 'fi-sr-only'"
        @click.stop
    >
        <Action :node="item.moveDownAction" />
    </component>
</template>
