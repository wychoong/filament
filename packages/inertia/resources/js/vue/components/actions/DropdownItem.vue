<script setup lang="ts">
import { MenuItem } from '@ui-sdk/vue/menu'
import { computed } from 'vue'
import type { ActionNode } from '../../../core/actions.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import ActionContent from './ActionContent.vue'
import { useActionClick } from './use-action-click.ts'

/**
 * An action in a dropdown, as a menu item with the dropdown item markup. Its click runs from the menu's selection,
 * so the keyboard runs it too.
 */
const props = defineProps<{ node: ActionNode }>()

const click = useActionClick(() => props.node)

const isLink = computed(() => Boolean(props.node.url) && !props.node.shouldPostToUrl)
</script>

<template>
    <MenuItem
        :class="node.attributes.class ?? 'fi-dropdown-list-item'"
        :style="node.attributes.style ?? undefined"
        :title="isFilled(node.tooltip) ? plainText(node.tooltip) : undefined"
        :disabled="node.isDisabled"
        @select="(event: Event) => click(event)"
    >
        <template v-if="isLink" #render="{ props: itemProps }">
            <a
                v-bind="itemProps"
                :href="node.url ?? undefined"
                :target="node.shouldOpenUrlInNewTab ? '_blank' : undefined"
                :rel="node.shouldOpenUrlInNewTab ? 'noopener noreferrer' : undefined"
            >
                <ActionContent :node="node" />
            </a>
        </template>
        <ActionContent :node="node" />
    </MenuItem>
</template>
