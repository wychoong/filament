<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import EntryWrapper from './EntryWrapper.vue'

/**
 * An entry whose content has the markup of a table column's cell (with the `fi-in-` classes the server computed),
 * rendered with that column's component.
 */
const props = defineProps<{ node: ComponentNode; content: Component }>()

const contentNode = computed(() => ({ ...props.node, props: props.node.props.content ?? {} }))
</script>

<template>
    <EntryWrapper :node="node">
        <template #default="{ isInteractive }">
            <component :is="content" :node="contentNode" :is-interactive="isInteractive" />
        </template>
    </EntryWrapper>
</template>
