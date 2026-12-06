<script setup lang="ts">
import { computed } from 'vue'
import { shouldToggleGridGroup } from '../../../core/table-layout.ts'
import {
    type GroupHeaderNode,
    groupHeaderButtonLabel,
    hasGroupHeaderContent,
} from '../../../core/table-structure.ts'
import Icon from '../Icon.vue'

/**
 * A group's header in a table with a columns layout (`generateGridGroupHeaderHtml()`), a list item rather than a row;
 * the group's checkbox is the default slot.
 */
const props = defineProps<{
    header: GroupHeaderNode
    collapseIcon: string | null
    isCollapsed: boolean
    hasCheckbox: boolean
}>()

const emit = defineEmits<{ toggle: [] }>()

const hasHeader = computed(
    () => hasGroupHeaderContent(props.header) || props.hasCheckbox,
)

const onClick = (event: MouseEvent) => {
    if (shouldToggleGridGroup(props.header, event.target)) {
        emit('toggle')
    }
}
</script>

<template>
    <div
        role="listitem"
        :aria-hidden="hasHeader ? undefined : true"
        :class="[
            'fi-ta-group-header',
            {
                'fi-collapsible': header.isCollapsible,
                'fi-collapsed': header.isCollapsible && isCollapsed,
            },
        ]"
        @click="onClick"
    >
        <slot />

        <div>
            <component :is="header.headingTag" class="fi-ta-group-heading">
                {{ header.label ? `${header.label}: ` : '' }}{{ header.title }}
            </component>
            <p v-if="header.description" class="fi-ta-group-description">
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
</template>
