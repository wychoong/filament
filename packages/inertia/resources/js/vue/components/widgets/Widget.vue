<script setup lang="ts">
import { usePage as useInertiaPage, usePoll } from '@inertiajs/vue3'
import { computed, watchEffect } from 'vue'
import type {
    ComponentNode,
    IconDefinition,
    SchemaNode,
} from '../../../core/types.ts'
import type { ChartNode } from '../../../core/widgets.ts'
import { usePage } from '../../context.ts'
import { resolveComponent } from '../../registry.ts'
import Missing from '../Missing.vue'
import Schema from '../Schema.vue'
import Table from '../table/Table.vue'
import type { TableNode } from '../table/types.ts'
import ChartWidget from './ChartWidget.vue'
import LoadingSection from './LoadingSection.vue'

type WidgetContent = {
    widget: string
    widgetClass: string
    table?: TableNode
    content?: SchemaNode | null
    chart?: ChartNode
    /** A custom widget's `$view`: the registered component renders it, with the widget's plain view data. */
    view?: string
    viewData?: Record<string, unknown>
    icons?: Record<string, IconDefinition>
}

/**
 * A widget on a page (`Livewire` schema component of a widget class). Its content is the page's `widgets` prop
 * under its key: there from the first response, or, for a lazy widget, once the browser has asked for the deferred
 * prop, with Filament's loading section in its place until then. A widget that polls reloads its own content at its
 * polling interval (`only: ['widgets.{key}']`).
 */
const props = defineProps<{ node: ComponentNode }>()

const key = props.node.props.widget as string
const inertiaPage = useInertiaPage<{
    widgets?: Record<string, WidgetContent | null>
}>()
const page = usePage()
const content = computed(() => inertiaPage.props.widgets?.[key])
const pollingInterval = props.node.props.pollingInterval as number | null
const gridColumn = computed(
    () =>
        props.node.props.widgetGridColumn as {
            class?: string
            style?: string
        } | null,
)

usePoll(
    pollingInterval ?? 60_000,
    { only: [`widgets.${key}`] },
    { autoStart: Boolean(pollingInterval) },
)

// A custom widget: the component registered under its `$view` (a module registered in PHP is loaded on demand), with a
// node whose props are the widget's key and view data.
const customWidget = computed(() => {
    const view = content.value?.view

    if (!view) {
        return null
    }

    return {
        component: resolveComponent(view) ?? Missing,
        node: {
            type: view,
            key,
            statePath: null,
            visibility: null,
            props: { widget: key, viewData: content.value?.viewData ?? {} },
            schemas: {},
        } satisfies ComponentNode,
    }
})

// The icons of a widget's content come with it, as it is a prop of its own.
watchEffect(() => {
    if (content.value?.icons) {
        page.addIcons(content.value.icons)
    }
})
</script>

<template>
    <LoadingSection
        v-if="content === undefined"
        :label="node.props.loadingLabel as string"
        :column-class="gridColumn?.class"
        :column-style="gridColumn?.style"
    />
    <div
        v-else-if="content !== null"
        :class="['fi-wi-widget', content.widgetClass, gridColumn?.class]"
        :style="gridColumn?.style ?? undefined"
    >
        <Table v-if="content.table" :table="content.table" is-embedded />
        <ChartWidget v-else-if="content.chart" :chart="content.chart" />
        <component :is="customWidget.component" v-else-if="customWidget" :node="customWidget.node" />
        <Schema v-else :schema="content.content ?? null" />
    </div>
</template>
