<script setup lang="ts">
import type { ItemNode } from '../../../core/items.ts'
import Action from '../actions/Action.vue'

/** An item's end actions: its extra actions, edit, clone and delete, each in a `tag` element. */
defineProps<{ item: ItemNode; tag: 'li' | 'div' }>()
</script>

<template>
    <component
        :is="tag"
        v-for="action in item.extraActions"
        :key="`extra-${action.name}`"
        @click.stop
    >
        <Action :node="action" />
    </component>
    <component :is="tag" v-if="item.editAction" @click.stop
        ><Action :node="item.editAction"
    /></component>
    <component :is="tag" v-if="item.cloneAction" @click.stop
        ><Action :node="item.cloneAction"
    /></component>
    <component :is="tag" v-if="item.deleteAction" @click.stop
        ><Action :node="item.deleteAction"
    /></component>
</template>
