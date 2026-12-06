<script setup lang="ts">
import { computed, ref } from 'vue'
import {
    isGroupInitiallyCollapsed,
    type NavigationGroup,
} from '../../core/layout.ts'
import { isFilled, plainText } from '../../core/text.ts'
import Icon from '../components/Icon.vue'
import TextContent from '../components/TextContent.vue'
import SidebarItem from './SidebarItem.vue'

const props = defineProps<{
    group: NavigationGroup
    collapseIcon: string | null
}>()

const isCollapsed = ref(isGroupInitiallyCollapsed(props.group))
const itemsId = computed(() => `fi-sidebar-group-items-${props.group.key}`)
</script>

<template>
    <li
        :class="[
            'fi-sidebar-group',
            {
                'fi-active': group.isActive,
                'fi-collapsible': group.isCollapsible,
                'fi-collapsed': isCollapsed,
            },
        ]"
    >
        <div v-if="isFilled(group.label)" class="fi-sidebar-group-btn">
            <Icon
                v-if="group.icon"
                :icon="group.icon"
                size="lg"
                class="fi-sidebar-group-icon"
            />

            <TextContent class="fi-sidebar-group-label" :text="group.label" />

            <button
                v-if="group.isCollapsible"
                type="button"
                class="fi-icon-btn fi-size-md fi-sidebar-group-collapse-btn"
                :title="plainText(group.label)"
                :aria-label="plainText(group.label)"
                :aria-controls="itemsId"
                :aria-expanded="!isCollapsed"
                @click="isCollapsed = !isCollapsed"
            >
                <Icon :icon="collapseIcon" />
            </button>
        </div>

        <ul v-if="!isCollapsed" :id="itemsId" class="fi-sidebar-group-items">
            <SidebarItem
                v-for="(item, index) in group.items"
                :key="item.url ?? index"
                :item="item"
            />
        </ul>
    </li>
</template>
