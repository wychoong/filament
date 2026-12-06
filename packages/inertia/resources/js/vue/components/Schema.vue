<script setup lang="ts">
import type { SchemaNode } from '../../core/types.ts'
import SchemaComponent from './SchemaComponent.vue'

/**
 * Renders a serialised schema with the same `fi-sc` grid markup as `Schema::toEmbeddedHtml()`.
 */
defineProps<{ schema: SchemaNode | null | undefined }>()
</script>

<template>
    <div
        v-if="schema && schema.components.length > 0"
        :class="[
            schema.attributes?.class,
            'fi-sc',
            {
                'fi-inline': schema.isInline,
                'fi-sc-has-gap': schema.hasGap,
                'fi-sc-dense': schema.isDense,
            },
            schema.alignment ? `fi-align-${schema.alignment}` : null,
        ]"
        :style="schema.attributes?.style ?? undefined"
    >
        <SchemaComponent
            v-for="(node, index) in schema.components"
            :key="node.key ?? `${node.type}-${index}`"
            :node="node"
            :is-inline="schema.isInline"
        />
    </div>
</template>
