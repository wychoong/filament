<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import ChildSchema from '../ChildSchema.vue'

/** `Grid`, `Group` (which shares its view name) and `EmbeddedSchema`: their child schema. */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <ChildSchema :node="node" />
</template>
