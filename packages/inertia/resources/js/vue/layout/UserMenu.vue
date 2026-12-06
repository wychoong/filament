<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/vue/popover'
import { ref } from 'vue'
import Action from '../components/actions/Action.vue'
import ThemeSwitcher from './ThemeSwitcher.vue'
import type { LayoutNode } from './types.ts'

defineProps<{ layout: LayoutNode; menu: NonNullable<LayoutNode['userMenu']> }>()

const isOpen = ref(false)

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
                    :aria-label="menu.label"
                    class="fi-user-menu-trigger"
                >
                    <img
                        :src="layout.user.avatarUrl"
                        :alt="layout.user.avatarAlt"
                        loading="lazy"
                        class="fi-avatar fi-circular fi-size-md fi-user-avatar"
                    />
                </PopoverTrigger>
            </div>

            <PopoverContent
                side="bottom"
                align="end"
                :side-offset="8"
                role="menu"
                class="fi-dropdown-panel"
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
