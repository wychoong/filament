<script setup lang="ts">
import type { ComponentNode } from '../../core/types.ts'
import Schema from './Schema.vue'

withDefaults(defineProps<{ node: ComponentNode; name?: string }>(), {
    name: 'default',
})
</script>

<template>
    <Schema :schema="node.schemas?.[name]" />
</template>
