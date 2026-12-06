<script setup lang="ts">
import { router } from '@inertiajs/core'
import { Menu, MenuContent, MenuGroup, MenuItem, MenuTrigger } from '@ui-sdk/vue/menu'
import { computed } from 'vue'
import type { NavigationGroup } from '../../core/layout.ts'
import Icon from '../components/Icon.vue'
import TextContent from '../components/TextContent.vue'
import VisitLink from '../components/VisitLink.vue'
import SidebarGroup from '../layout/SidebarGroup.vue'

/**
 * A page's sub-navigation (`page.subNavigation`): the sidebar at the start or the end, or tabs at the top
 * (`part="sidebar"`), and the mobile dropdown of the same items, shown on small screens by the theme's CSS
 * (`part="mobile"`), as the Blade page renders them.
 */
const props = defineProps<{
    subNavigation: {
        position: string
        groups: NavigationGroup[]
        mobileButtonClass: string
        mobileButtonIcon: string | null
    }
    part: 'mobile' | 'sidebar'
}>()

const items = computed(() => props.subNavigation.groups.flatMap((group) => group.items))
const activeItem = computed(() => items.value.find((item) => item.isActive))
</script>

<template>
    <div v-if="part === 'mobile'" class="fi-dropdown fi-page-sub-navigation-dropdown">
        <Menu>
            <div class="fi-dropdown-trigger">
                <MenuTrigger type="button" :class="subNavigation.mobileButtonClass">
                    <TextContent :text="activeItem?.label" />
                    <Icon :icon="subNavigation.mobileButtonIcon" />
                </MenuTrigger>
            </div>
            <MenuContent side="bottom" align="start" :side-offset="8" class="fi-dropdown-panel fi-width-xs">
                <MenuGroup class="fi-dropdown-list">
                    <MenuItem
                        v-for="(item, index) in items"
                        :key="index"
                        :class="['fi-dropdown-list-item', { 'fi-active': item.isActive }]"
                        @select="() => item.url && router.visit(item.url)"
                    >
                        <Icon :icon="item.icon" />
                        <TextContent class="fi-dropdown-list-item-label" :text="item.label" />
                    </MenuItem>
                </MenuGroup>
            </MenuContent>
        </Menu>
    </div>
    <nav v-else-if="subNavigation.position === 'top'" class="fi-tabs fi-page-sub-navigation-tabs">
        <VisitLink
            v-for="(item, index) in items"
            :key="index"
            :href="item.url ?? '#'"
            :aria-current="item.isActive ? 'page' : undefined"
            :class="['fi-tabs-item', { 'fi-active': item.isActive }]"
        >
            <Icon :icon="item.icon" />
            <TextContent class="fi-tabs-item-label" :text="item.label" />
        </VisitLink>
    </nav>
    <div v-else class="fi-page-sub-navigation-sidebar-ctn">
        <ul class="fi-page-sub-navigation-sidebar">
            <SidebarGroup v-for="group in subNavigation.groups" :key="group.key" :group="group" :collapse-icon="null" />
        </ul>
    </div>
</template>
