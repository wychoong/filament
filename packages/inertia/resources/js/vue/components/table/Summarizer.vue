<script setup lang="ts">
import { computed } from 'vue'
import type { SummarizerNode } from '../../../core/table.ts'
import type { HtmlAttributes } from '../../../core/types.ts'
import { resolveComponent } from '../../registry.ts'
import Icon from '../Icon.vue'
import MissingView from '../MissingView.vue'
import TextContent from '../TextContent.vue'

/**
 * A summarizer, with the markup of its `toEmbeddedHtml()`; a custom summarizer renders the component registered under
 * its type.
 */
const props = defineProps<{ summarizer: SummarizerNode }>()

const isBuiltIn = computed(() =>
    ['text', 'range', 'values', 'icon-count'].includes(props.summarizer.type),
)
const custom = computed(() =>
    isBuiltIn.value ? null : resolveComponent(props.summarizer.type),
)
const customNode = computed(() => ({
    type: props.summarizer.type,
    key: null,
    statePath: null,
    visibility: null,
    props: props.summarizer,
    schemas: {},
}))
const iconItems = computed(
    () =>
        (props.summarizer.items ?? []) as Array<{
            count: number
            icon: string | null
            attributes: HtmlAttributes
        }>,
)
</script>

<template>
    <template v-if="!isBuiltIn">
        <component :is="custom" v-if="custom" :node="customNode" />
        <MissingView v-else :view="summarizer.type" />
    </template>
    <div
        v-else
        :class="summarizer.attributes?.class ?? undefined"
        :style="summarizer.attributes?.style ?? undefined"
    >
        <span v-if="summarizer.label" :class="summarizer.labelClass">{{
            summarizer.label
        }}</span>
        <TextContent
            v-if="summarizer.type === 'text'"
            :text="summarizer.value ?? null"
        />
        <span
            v-if="
                summarizer.type === 'range' &&
                (summarizer.from || summarizer.to)
            "
        >
            {{ summarizer.from
            }}{{ summarizer.from && summarizer.to ? ' - ' : ''
            }}{{ summarizer.to }}
        </span>
        <ul
            v-if="
                summarizer.type === 'values' &&
                (summarizer.items?.length ?? 0) > 0
            "
            :class="summarizer.isBulleted ? 'fi-bulleted' : undefined"
        >
            <li v-for="(item, index) in summarizer.items" :key="index">
                {{ item }}
            </li>
        </ul>
        <ul v-if="summarizer.type === 'icon-count' && iconItems.length > 0">
            <li v-for="(entry, index) in iconItems" :key="index">
                <span>{{ entry.count }}</span>
                <Icon
                    :icon="entry.icon"
                    size="lg"
                    :class="entry.attributes.class"
                    :style="entry.attributes.style ?? undefined"
                />
            </li>
        </ul>
    </div>
</template>
