<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import TextContent from '../TextContent.vue'
import EntryWrapper from './EntryWrapper.vue'

/** `KeyValueEntry`, with the table of `toEmbeddedHtml()`. */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <EntryWrapper :node="node">
        <table :class="node.props.attributes?.class" :style="node.props.attributes?.style ?? undefined">
            <thead>
                <tr>
                    <th scope="col">{{ node.props.keyLabel }}</th>
                    <th scope="col">{{ node.props.valueLabel }}</th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(row, index) in node.props.rows" :key="index">
                    <th scope="row">{{ row.key }}</th>
                    <TextContent tag="td" :text="row.value" />
                </tr>
                <tr v-if="node.props.rows.length === 0">
                    <TextContent tag="td" colspan="2" class="fi-in-placeholder" :text="node.props.placeholder" />
                </tr>
            </tbody>
        </table>
    </EntryWrapper>
</template>
