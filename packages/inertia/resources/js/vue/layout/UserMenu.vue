<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/vue/popover'
import { computed, ref } from 'vue'
import Action from '../components/actions/Action.vue'
import Icon from '../components/Icon.vue'
import ThemeSwitcher from './ThemeSwitcher.vue'
import type { LayoutNode } from './types.ts'

const props = defineProps<{
    layout: LayoutNode
    menu: NonNullable<LayoutNode['userMenu']>
}>()

const isOpen = ref(false)

// In the sidebar the trigger shows the user's name, and the menu opens above it.
const isInSidebar = computed(() => props.menu.position === 'sidebar')

const close = () => {
    isOpen.value = false
}
</script>

<template>
    <div class="fi-dropdown fi-user-menu">
        <Popover v-model:open="isOpen">
            <div class="fi-dropdown-trigger">
                <PopoverTrigger
                    type="button"
                    :aria-label="isInSidebar ? menu.triggerLabel : menu.label"
                    class="fi-user-menu-trigger"
                >
                    <img
                        :src="layout.user.avatarUrl"
                        :alt="layout.user.avatarAlt"
                        loading="lazy"
                        class="fi-avatar fi-circular fi-size-md fi-user-avatar"
                    />

                    <template v-if="isInSidebar">
                        <span class="fi-user-menu-trigger-text">{{
                            layout.user.name
                        }}</span>

                        <Icon :icon="menu.icons.toggle" />
                    </template>
                </PopoverTrigger>
            </div>

            <PopoverContent
                :side="isInSidebar ? 'top' : 'bottom'"
                align="end"
                :side-offset="8"
                role="menu"
                class="fi-dropdown-panel"
                :style="
                    // In the sidebar the menu is as wide as its trigger, as in the Blade sidebar, where the panel
                    // is laid out inside the footer; this one is positioned against the viewport.
                    isInSidebar
                        ? { width: 'max(14rem, var(--anchor-width))' }
                        : undefined
                "
            >
                <div
                    v-if="menu.itemsBeforeThemeSwitcher.length > 0"
                    class="fi-dropdown-list"
                >
                    <Action
                        v-for="item in menu.itemsBeforeThemeSwitcher"
                        :key="item.key"
                        :node="item"
                        :on-clicked="close"
                    />
                </div>

                <div v-if="menu.themeSwitcher" class="fi-dropdown-list">
                    <ThemeSwitcher
                        :switcher="menu.themeSwitcher"
                        @change="close"
                    />
                </div>

                <div
                    v-if="menu.itemsAfterThemeSwitcher.length > 0"
                    class="fi-dropdown-list"
                >
                    <Action
                        v-for="item in menu.itemsAfterThemeSwitcher"
                        :key="item.key"
                        :node="item"
                        :on-clicked="close"
                    />
                </div>
            </PopoverContent>
        </Popover>
    </div>
</template>
