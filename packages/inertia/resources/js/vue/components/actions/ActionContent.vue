<script setup lang="ts">
import { computed } from 'vue'
import { ACTION_VIEW_CLASSES, type ActionNode } from '../../../core/actions.ts'
import { isFilled } from '../../../core/text.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'

/**
 * The inside of an action, as the Blade button, link, icon button, badge and dropdown item render it.
 */
const props = defineProps<{ node: ActionNode }>()

const viewClass = computed(() => ACTION_VIEW_CLASSES[props.node.view])
</script>

<template>
    <template v-if="node.view === 'grouped'">
        <Icon :icon="node.icon" :size="node.iconSize ?? 'md'" :class="node.iconClass ?? undefined" />
        <TextContent class="fi-dropdown-list-item-label" :text="node.label" />
        <TextContent
            v-if="isFilled(node.badge)"
            :class="node.badgeClass ?? 'fi-badge'"
            :text="node.badge"
        />
    </template>
    <template v-else-if="node.view === 'icon-button'">
        <Icon :icon="node.icon" :size="node.iconSize ?? 'md'" :class="node.iconClass ?? undefined" />
        <div v-if="isFilled(node.badge)" :class="`${viewClass}-badge-ctn`">
            <TextContent :class="node.badgeClass ?? 'fi-badge'" :text="node.badge" />
        </div>
    </template>
    <template v-else>
        <Icon
            v-if="node.iconPosition === 'before'"
            :icon="node.icon"
            :size="node.iconSize ?? 'md'"
            :class="node.iconClass ?? undefined"
        />
        <template v-if="!node.isLabelHidden">
            <TextContent v-if="node.view === 'link'" class="fi-link-label" :text="node.label" />
            <span v-else-if="node.view === 'badge'" class="fi-badge-label-ctn">
                <TextContent class="fi-badge-label" :text="node.label" />
            </span>
            <TextContent v-else :text="node.label" />
        </template>
        <Icon
            v-if="node.iconPosition === 'after'"
            :icon="node.icon"
            :size="node.iconSize ?? 'md'"
            :class="node.iconClass ?? undefined"
        />
        <div v-if="isFilled(node.badge)" :class="`${viewClass}-badge-ctn`">
            <TextContent :class="node.badgeClass ?? 'fi-badge'" :text="node.badge" />
        </div>
    </template>
</template>
