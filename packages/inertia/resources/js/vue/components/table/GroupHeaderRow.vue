<script setup lang="ts">
import { computed } from 'vue'
import {
    type GroupHeaderNode,
    groupHeaderButtonLabel,
    hasGroupHeaderContent,
} from '../../../core/table-structure.ts'
import Icon from '../Icon.vue'

/**
 * A group's header row (`generateTableGroupHeaderHtml()`): the heading (prefixed with the grouping's label when it
 * asks for it), the description, and the collapse button of a collapsible group. The group's checkbox is the
 * `checkbox` slot.
 */
const props = defineProps<{
    header: GroupHeaderNode
    colSpan: number
    hasSelection: boolean
    collapseIcon: string | null
    isCollapsed: boolean
    hasCheckbox: boolean
}>()

const emit = defineEmits<{ toggle: [] }>()

const hasHeader = computed(() => hasGroupHeaderContent(props.header))
</script>

<template>
    <tr
        :aria-hidden="hasHeader || hasCheckbox ? undefined : true"
        :class="[
            'fi-ta-row fi-ta-group-header-row',
            { 'fi-ta-group-header-row-with-selection': hasCheckbox },
        ]"
    >
        <td v-if="hasSelection" class="fi-ta-cell fi-ta-group-selection-cell">
            <slot name="checkbox" />
        </td>
        <td :colspan="colSpan" class="fi-ta-group-header-cell">
            <div
                :class="[
                    'fi-ta-group-header',
                    {
                        'fi-collapsible': header.isCollapsible,
                        'fi-collapsed': header.isCollapsible && isCollapsed,
                    },
                ]"
                @click="header.isCollapsible ? emit('toggle') : undefined"
            >
                <div>
                    <component
                        :is="header.headingTag"
                        class="fi-ta-group-heading"
                    >
                        {{ header.label ? `${header.label}: ` : ''
                        }}{{ header.title }}
                    </component>
                    <p
                        v-if="header.description"
                        class="fi-ta-group-description"
                    >
                        {{ header.description }}
                    </p>
                </div>

                <button
                    v-if="header.isCollapsible"
                    type="button"
                    :aria-label="groupHeaderButtonLabel(header)"
                    :aria-expanded="!isCollapsed"
                    class="fi-icon-btn fi-size-sm"
                >
                    <Icon :icon="collapseIcon" size="sm" />
                </button>
            </div>
        </td>
    </tr>
</template>
