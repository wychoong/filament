<script setup lang="ts">
import { router } from '@inertiajs/core'
import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { DESKTOP_QUERY, isDesktop } from '../../core/layout.ts'
import Icon from '../components/Icon.vue'
import DatabaseNotifications from '../components/panel/DatabaseNotifications.vue'
import GlobalSearch from '../components/panel/GlobalSearch.vue'
import Logo from './Logo.vue'
import SidebarGroup from './SidebarGroup.vue'
import type { LayoutNode } from './types.ts'
import UserMenu from './UserMenu.vue'

/**
 * The panel's layout, with the markup of the `filament-panels::components.layout.index` Blade layout: the topbar
 * with the user menu, the sidebar with the navigation, and the main content (the default slot).
 */
const props = defineProps<{ layout: LayoutNode }>()

const isSidebarOpen = ref(isDesktop())

// Classes on `<body>` while the layout is mounted, as the Blade layout renders them on it.
let bodyClasses: string[] = []

watchEffect(() => {
    document.body.classList.remove(...bodyClasses)
    bodyClasses = [
        props.layout.hasNavigation ? 'fi-body-has-navigation' : null,
        props.layout.hasTopbar ? 'fi-body-has-topbar' : null,
    ].filter((name): name is string => name !== null)
    document.body.classList.add(...bodyClasses)
})

// The sidebar closes on mobile after a visit, and follows the screen size across the breakpoint.
let stop = () => {}

onMounted(() => {
    const query = window.matchMedia(DESKTOP_QUERY)
    const onChange = () => {
        isSidebarOpen.value = query.matches
    }

    query.addEventListener('change', onChange)

    const removeListener = router.on('navigate', () => {
        if (!query.matches) {
            isSidebarOpen.value = false
        }
    })

    stop = () => {
        query.removeEventListener('change', onChange)
        removeListener()
    }
})

onBeforeUnmount(() => {
    stop()
    document.body.classList.remove(...bodyClasses)
})
</script>

<template>
    <a href="#fi-main-content" class="fi-skip-link fi-sr-only">{{
        layout.skipToContentLabel
    }}</a>

    <div v-if="layout.hasTopbar" class="fi-topbar-ctn">
        <nav :aria-label="layout.topbarLabel" class="fi-topbar">
            <template v-if="layout.hasNavigation">
                <button
                    v-if="isSidebarOpen"
                    type="button"
                    class="fi-icon-btn fi-size-md fi-topbar-close-sidebar-btn"
                    :title="layout.sidebarCollapseLabel"
                    :aria-label="layout.sidebarCollapseLabel"
                    aria-controls="fi-main-sidebar"
                    aria-expanded="true"
                    @click="isSidebarOpen = false"
                >
                    <Icon :icon="layout.icons.sidebarClose" size="lg" />
                </button>
                <button
                    v-else
                    type="button"
                    class="fi-icon-btn fi-size-md fi-topbar-open-sidebar-btn"
                    :title="layout.sidebarExpandLabel"
                    :aria-label="layout.sidebarExpandLabel"
                    aria-controls="fi-main-sidebar"
                    aria-expanded="false"
                    @click="isSidebarOpen = true"
                >
                    <Icon :icon="layout.icons.sidebarOpen" size="lg" />
                </button>
            </template>

            <div class="fi-topbar-start">
                <Logo :layout="layout" />
            </div>

            <div class="fi-topbar-end">
                <slot
                    v-if="layout.globalSearch?.position === 'topbar'"
                    name="globalSearch"
                >
                    <GlobalSearch :search="layout.globalSearch" />
                </slot>

                <slot
                    v-if="layout.databaseNotifications?.position === 'topbar'"
                    name="databaseNotifications"
                >
                    <DatabaseNotifications
                        :notifications="layout.databaseNotifications"
                    />
                </slot>

                <UserMenu
                    v-if="layout.userMenu?.position === 'topbar'"
                    :layout="layout"
                    :menu="layout.userMenu"
                />
            </div>
        </nav>
    </div>

    <div class="fi-layout">
        <template v-if="layout.hasNavigation">
            <div
                v-if="isSidebarOpen"
                class="fi-sidebar-close-overlay"
                @click="isSidebarOpen = false"
            />

            <div
                id="fi-main-sidebar"
                :class="[
                    'fi-sidebar',
                    'fi-main-sidebar',
                    { 'fi-sidebar-open': isSidebarOpen },
                ]"
            >
                <div class="fi-sidebar-header-ctn">
                    <header class="fi-sidebar-header">
                        <div class="fi-sidebar-header-logo-ctn">
                            <Logo :layout="layout" />
                        </div>
                    </header>

                    <slot
                        v-if="layout.globalSearch?.position === 'sidebar'"
                        name="globalSearch"
                    >
                        <GlobalSearch :search="layout.globalSearch" />
                    </slot>

                </div>

                <nav
                    :aria-label="layout.navigationLabel"
                    class="fi-sidebar-nav"
                >
                    <ul class="fi-sidebar-nav-groups">
                        <SidebarGroup
                            v-for="group in layout.navigation"
                            :key="group.key"
                            :group="group"
                            :collapse-icon="layout.icons.groupCollapse"
                        />
                    </ul>
                </nav>

                <!-- The database notifications and the user menu when they are in the sidebar (the default for a panel
                     without a top bar), below the navigation, as the Blade sidebar renders them. -->
                <div
                    v-if="
                        layout.databaseNotifications?.position === 'sidebar' ||
                        layout.userMenu?.position === 'sidebar'
                    "
                    class="fi-sidebar-footer"
                >
                    <slot
                        v-if="
                            layout.databaseNotifications?.position === 'sidebar'
                        "
                        name="databaseNotifications"
                    >
                        <DatabaseNotifications
                            :notifications="layout.databaseNotifications"
                        />
                    </slot>

                    <UserMenu
                        v-if="layout.userMenu?.position === 'sidebar'"
                        :layout="layout"
                        :menu="layout.userMenu"
                    />
                </div>
            </div>
        </template>

        <div
            :class="[
                'fi-main-ctn',
                { 'fi-main-ctn-sidebar-open': isSidebarOpen },
            ]"
            style="display: flex; opacity: 1"
        >
            <main
                id="fi-main-content"
                tabindex="-1"
                :class="['fi-main', layout.maxContentWidthClass]"
            >
                <slot />
            </main>
        </div>
    </div>
</template>
