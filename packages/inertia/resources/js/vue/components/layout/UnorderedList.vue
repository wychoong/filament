<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import BareSchemaComponent from '../BareSchemaComponent.vue'

/**
 * `UnorderedList::toEmbeddedHtml()`: each child in a list item, in the list's columns.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <ul :class="node.props.class" :style="node.props.style ?? undefined">
        <li
            v-for="(child, index) in node.schemas?.default?.components ?? []"
            :key="child.key ?? `${child.type}-${index}`"
        >
            <BareSchemaComponent :node="child" />
        </li>
    </ul>
</template>
