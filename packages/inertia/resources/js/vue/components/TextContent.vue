<script setup lang="ts">
import type { Text } from '../../core/types.ts'

/**
 * Serialised text inside an element: plain text as its text, and text the developer marked as HTML (`Htmlable` in
 * PHP) as its inner HTML. Attributes such as `class` go to the element.
 */
withDefaults(defineProps<{ text: Text | number; tag?: string }>(), {
    tag: 'span',
})
</script>

<template>
    <component
        :is="tag"
        v-if="text && typeof text === 'object'"
        v-html="text.html"
    />
    <component :is="tag" v-else>{{ text ?? '' }}</component>
</template>
