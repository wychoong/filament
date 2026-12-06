<script setup lang="ts">
import { usePage as useInertiaPage } from '@inertiajs/vue3'
import { Tabs as TabsRoot, TabsList, TabsPanel } from '@ui-sdk/vue/tabs'
import { computed, ref } from 'vue'
import { tableUrl } from '../../../core/table.ts'
import { initialTabKey, persistTab } from '../../../core/tabs.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { usePage } from '../../context.ts'
import ChildSchema from '../ChildSchema.vue'
import TabButton from './TabButton.vue'

/**
 * The `Tabs` schema component, with the markup of `Tabs::toEmbeddedHtml()`. UI SDK's `Tabs` provides the behaviour
 * (roles, roving focus, arrow keys, vertical orientation). Tabs are selected in the browser (`initialTabKey()` /
 * `persistTab()` in the shared core); tabs that follow a host property (`livewireProperty()`, such as a record page's
 * relation managers) only have the selected tab's content, and selecting another visits the URL that sets it.
 */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()
const inertiaPage = useInertiaPage<{
    page?: { queryStringParameters?: Record<string, string> }
}>()
const p = computed(() => props.node.props)
const tabs = computed(
    () => (props.node.schemas?.default?.components ?? []) as ComponentNode[],
)
const keys = computed(() => tabs.value.map((tab) => String(tab.props.tabKey)))
const isPropertyTabs = computed(() => Boolean(p.value.livewireProperty))
const browserValue = ref<string | null>(
    isPropertyTabs.value ? null : initialTabKey(p.value, keys.value),
)
const isPending = ref(false)

const value = computed(() =>
    isPropertyTabs.value
        ? String(p.value.activeTabKey ?? '')
        : browserValue.value,
)

const select = (key: string) => {
    if (!isPropertyTabs.value) {
        browserValue.value = key
        persistTab(p.value, key)

        return
    }

    const parameter =
        inertiaPage.props.page?.queryStringParameters?.[
            p.value.livewireProperty
        ] ?? null

    if (key === value.value || isPending.value || !parameter) {
        return
    }

    isPending.value = true
    page.reloadPage(
        tableUrl(window.location.href, {
            [parameter]: key === '' ? null : key,
        }),
        () => {
            isPending.value = false
        },
    )
}

const rootClass = computed(() => [
    'fi-sc-tabs',
    {
        'fi-contained': Boolean(p.value.isContained),
        'fi-vertical': Boolean(p.value.isVertical),
    },
])
const headerClass = computed(() => [
    'fi-tabs',
    {
        'fi-contained': Boolean(p.value.isContained),
        'fi-vertical': Boolean(p.value.isVertical),
    },
])
const startHooks = computed(() => (p.value.startRenderHooks ?? []).join(''))
const endHooks = computed(() => (p.value.endRenderHooks ?? []).join(''))
</script>

<template>
    <!-- Without panels the tabs are a group of toggle buttons, as Blade renders them (`aria-pressed`). -->
    <div
        v-if="p.hasTabPanels === false"
        :id="p.id ?? undefined"
        :class="rootClass"
    >
        <div :class="headerClass">
            <div v-if="startHooks.trim()" v-html="startHooks" />
            <div role="group" :aria-label="p.label" class="fi-sc-tabs-tablist">
                <TabButton
                    v-for="tab in tabs"
                    :key="tab.key ?? tab.props.tabKey"
                    :tab="tab"
                    :is-active="String(tab.props.tabKey) === value"
                    is-toggle-button
                    @select="select"
                />
            </div>
            <div v-if="endHooks.trim()" v-html="endHooks" />
        </div>
    </div>
    <TabsRoot
        v-else
        :id="p.id ?? undefined"
        :class="rootClass"
        :value="value"
        :orientation="p.isVertical ? 'vertical' : 'horizontal'"
        @value-change="(next: string | null) => next !== null && select(next)"
    >
        <div :class="headerClass">
            <div v-if="startHooks.trim()" v-html="startHooks" />
            <TabsList
                :aria-label="p.label"
                :aria-disabled="isPending ? 'true' : undefined"
                :class="['fi-sc-tabs-tablist', { 'fi-disabled': isPending }]"
            >
                <TabButton
                    v-for="tab in tabs"
                    :key="tab.key ?? tab.props.tabKey"
                    :tab="tab"
                    :is-active="String(tab.props.tabKey) === value"
                />
            </TabsList>
            <div v-if="endHooks.trim()" v-html="endHooks" />
        </div>
        <!-- Panels stay in the page while another tab is selected, as Blade keeps them, hidden by `fi-active`. -->
        <TabsPanel
            v-for="tab in tabs"
            :key="tab.key ?? tab.props.tabKey"
            :value="String(tab.props.tabKey)"
            :id="tab.props.panelId"
            keep-mounted
            :class="[
                'fi-sc-tabs-tab',
                { 'fi-active': String(tab.props.tabKey) === value },
            ]"
        >
            <ChildSchema :node="tab" />
        </TabsPanel>
    </TabsRoot>
</template>
