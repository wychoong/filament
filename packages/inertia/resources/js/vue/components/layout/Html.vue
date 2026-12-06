<script setup lang="ts">
/**
 * `Html::toEmbeddedHtml()`: HTML the developer gave as `Htmlable` (or text).
 */
defineProps<{ node: { props: Record<string, any> } }>()
</script>

<template>
    <div
        v-if="node.props.content && typeof node.props.content === 'object'"
        v-html="node.props.content.html"
    />
    <template
        v-else-if="
            node.props.content !== null && node.props.content !== undefined
        "
        >{{ node.props.content }}</template
    >
</template>
