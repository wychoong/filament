<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import MissingView from '../MissingView.vue'
import NativeSelect from './NativeSelect.vue'

/**
 * The select field: the native `<select>`, or Filament's JavaScript select (searchable, multiple, server search).
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <NativeSelect v-if="node.props.isNative" :node="node" />
    <MissingView v-else view="filament-forms::components.select (searchable)" />
</template>
