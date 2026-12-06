<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import EmptyCell from '../table/EmptyCell.vue'
import CodeContent from './CodeContent.vue'
import EntryWrapper from './EntryWrapper.vue'

/** `CodeEntry`: the code highlighted on the server by Phiki (as Blade renders it), copyable. */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <EntryWrapper :node="node">
        <template #default="{ isInteractive }">
            <EmptyCell v-if="node.props.content.isEmpty" :props="node.props.content" />
            <CodeContent v-else :content="node.props.content" :is-interactive="isInteractive" />
        </template>
    </EntryWrapper>
</template>
