<script setup lang="ts">
import { type Component, onMounted, shallowRef } from 'vue'
import type { ComponentNode } from '../../../../core/types.ts'

/**
 * An editor's content from its own chunk (TipTap, EasyMDE or CodeMirror 6), loaded when a field of that kind is shown,
 * with the loading state of an async component (`fi-loading-placeholder-content`) meanwhile.
 */
const props = defineProps<{
    node: ComponentNode
    load: () => Promise<{ default: Component }>
}>()

const content = shallowRef<Component | null>(null)

onMounted(() => {
    void props.load().then((module) => {
        content.value = module.default
    })
})
</script>

<template>
    <component :is="content" v-if="content" :node="node" />
    <div v-else class="fi-loading-placeholder-content" />
</template>
