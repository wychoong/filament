<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import TextContent from '../TextContent.vue'

defineProps<{ node: ComponentNode }>()
</script>

<template>
    <span v-if="node.props.isBadge" :class="node.props.class">
        <span class="fi-badge-label-ctn">
            <TextContent class="fi-badge-label" :text="node.props.content" />
        </span>
    </span>
    <TextContent v-else :class="node.props.class" :text="node.props.content" />
</template>
