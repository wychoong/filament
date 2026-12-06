<script setup lang="ts">
import { TabsTab } from '@ui-sdk/vue/tabs'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useCondition } from '../../context.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import Tooltip from '../Tooltip.vue'

/**
 * A tab's header button: its icon, label and badge, as `Tabs::toEmbeddedHtml()` renders them. Inside UI SDK's tab
 * list, or as a toggle button (`aria-pressed`) without panels. A tab hidden by a client-side condition is not shown.
 */
const props = defineProps<{
    tab: ComponentNode
    isActive: boolean
    isToggleButton?: boolean
}>()

const emit = defineEmits<{ select: [key: string] }>()

const isVisible = useCondition(() => props.tab.visibility)
</script>

<template>
    <button
        v-if="isToggleButton"
        type="button"
        :id="tab.props.tabId"
        :data-tab-key="tab.props.tabKey"
        :aria-pressed="isActive"
        :class="['fi-tabs-item', { 'fi-active': isActive }]"
        :hidden="!isVisible"
        @click="emit('select', String(tab.props.tabKey))"
    >
        <Icon
            v-if="tab.props.icon && tab.props.iconPosition !== 'after'"
            :icon="tab.props.icon"
        />
        <TextContent class="fi-tabs-item-label" :text="tab.props.label" />
        <Icon
            v-if="tab.props.icon && tab.props.iconPosition === 'after'"
            :icon="tab.props.icon"
        />
        <Tooltip
            v-if="isFilled(tab.props.badge)"
            :content="tab.props.badgeTooltip"
        >
            <template #trigger="{ props: triggerProps }">
                <span
                    v-bind="triggerProps"
                    :class="
                        tab.props.badgeAttributes?.class ??
                        'fi-badge fi-size-sm'
                    "
                    :style="tab.props.badgeAttributes?.style ?? undefined"
                >
                    <Icon
                        v-if="
                            tab.props.badgeIcon &&
                            tab.props.badgeIconPosition !== 'after'
                        "
                        :icon="tab.props.badgeIcon"
                        size="sm"
                    />
                    <span class="fi-badge-label-ctn"
                        ><TextContent
                            class="fi-badge-label"
                            :text="tab.props.badge"
                    /></span>
                    <Icon
                        v-if="
                            tab.props.badgeIcon &&
                            tab.props.badgeIconPosition === 'after'
                        "
                        :icon="tab.props.badgeIcon"
                        size="sm"
                    />
                </span>
            </template>
        </Tooltip>
    </button>
    <TabsTab
        v-else
        :value="String(tab.props.tabKey)"
        :id="tab.props.tabId"
        :data-tab-key="tab.props.tabKey"
        :disabled="!isVisible"
        :hidden="!isVisible"
        :class="['fi-tabs-item', { 'fi-active': isActive }]"
    >
        <Icon
            v-if="tab.props.icon && tab.props.iconPosition !== 'after'"
            :icon="tab.props.icon"
        />
        <TextContent class="fi-tabs-item-label" :text="tab.props.label" />
        <Icon
            v-if="tab.props.icon && tab.props.iconPosition === 'after'"
            :icon="tab.props.icon"
        />
        <Tooltip
            v-if="isFilled(tab.props.badge)"
            :content="tab.props.badgeTooltip"
        >
            <template #trigger="{ props: triggerProps }">
                <span
                    v-bind="triggerProps"
                    :class="
                        tab.props.badgeAttributes?.class ??
                        'fi-badge fi-size-sm'
                    "
                    :style="tab.props.badgeAttributes?.style ?? undefined"
                >
                    <Icon
                        v-if="
                            tab.props.badgeIcon &&
                            tab.props.badgeIconPosition !== 'after'
                        "
                        :icon="tab.props.badgeIcon"
                        size="sm"
                    />
                    <span class="fi-badge-label-ctn"
                        ><TextContent
                            class="fi-badge-label"
                            :text="tab.props.badge"
                    /></span>
                    <Icon
                        v-if="
                            tab.props.badgeIcon &&
                            tab.props.badgeIconPosition === 'after'
                        "
                        :icon="tab.props.badgeIcon"
                        size="sm"
                    />
                </span>
            </template>
        </Tooltip>
    </TabsTab>
</template>
