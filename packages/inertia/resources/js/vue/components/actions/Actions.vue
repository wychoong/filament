<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import TextContent from '../TextContent.vue'
import Action from './Action.vue'

/**
 * The `Actions` schema component, with the same markup as `Actions::toEmbeddedHtml()`.
 */
const props = defineProps<{ node: ComponentNode }>()

const actions = computed(() => props.node.schemas?.default?.components ?? [])
</script>

<template>
    <div
        :id="node.props.id ?? undefined"
        :class="[
            'fi-sc-actions',
            node.props.verticalAlignment ? `fi-vertical-align-${node.props.verticalAlignment}` : null,
        ]"
    >
        <div v-if="isFilled(node.props.label)" class="fi-sc-actions-label-ctn">
            <TextContent tag="div" class="fi-sc-actions-label" :text="node.props.label" />
        </div>

        <div
            v-if="actions.length > 0"
            :class="[
                'fi-ac',
                {
                    'fi-width-full': node.props.isFullWidth,
                    [`fi-align-${node.props.alignment}`]: !node.props.isFullWidth && Boolean(node.props.alignment),
                },
            ]"
        >
            <Action v-for="(action, index) in actions" :key="action.key ?? index" :node="action" />
        </div>
    </div>
</template>
