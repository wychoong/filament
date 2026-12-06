<script setup lang="ts">
import { computed, mergeProps } from 'vue'
import Tooltip from '../Tooltip.vue'
import TextItemContent from './TextItemContent.vue'
import type { TextItem } from './types.ts'
import { useCopyable } from './use-copyable.ts'

/**
 * A text item's element (`tag`, with the item's or the given attributes), and inside it the `<span>` around its
 * content when it is a badge, copyable or has a tooltip, with the copy behaviour of `filamentCopyable`. On its own
 * (not inside the cell's link or button, and without links inside), it is a button for the keyboard, labelled with
 * the copy label, and announces the message.
 */
const props = withDefaults(
    defineProps<{
        item: TextItem
        isInteractive: boolean
        tag: string
        isHidden?: boolean
        /** The element's attributes, when they are not the item's own (a single item uses the cell's). */
        attributes?: { class?: string | null; style?: string | null } | null
    }>(),
    { isHidden: false, attributes: undefined },
)

const hasLinks = computed(
    () => Boolean(props.item.url) || Boolean(props.item.parts?.some((part) => part.url)),
)
const isStandalone = computed(() => Boolean(props.item.copyable) && !props.isInteractive && !hasLinks.value)
const { feedback, triggerAttributes } = useCopyable(() => props.item.copyable, isStandalone)

const elementAttributes = computed(() => props.attributes ?? props.item.attributes)

// HTML the server marked as safe is the element's inner HTML when it is the item's only content, as in Blade.
const html = computed(() =>
    props.item.text && typeof props.item.text === 'object' && !props.item.icon && !props.item.url && !props.item.parts
        ? props.item.text.html
        : null,
)
</script>

<template>
    <component
        :is="tag"
        v-if="!item.content && html !== null"
        :class="elementAttributes?.class"
        :style="elementAttributes?.style ?? undefined"
        :hidden="isHidden || undefined"
        v-html="html"
    />
    <component
        :is="tag"
        v-else-if="!item.content"
        :class="elementAttributes?.class"
        :style="elementAttributes?.style ?? undefined"
        :hidden="isHidden || undefined"
    >
        <TextItemContent :item="item" />
    </component>
    <component
        :is="tag"
        v-else
        :class="elementAttributes?.class"
        :style="elementAttributes?.style ?? undefined"
        :hidden="isHidden || undefined"
    >
        <Tooltip
            :content="feedback ?? item.tooltip"
            :is-always-mounted="Boolean(item.copyable)"
            :open="feedback !== null ? true : undefined"
        >
            <template #trigger="{ props: triggerProps }">
                <span
                    v-if="html !== null"
                    v-bind="mergeProps(triggerAttributes(), triggerProps)"
                    :class="item.content.class"
                    :style="item.content.style ?? undefined"
                    v-html="html"
                />
                <span
                    v-else
                    v-bind="mergeProps(triggerAttributes(), triggerProps)"
                    :class="item.content.class"
                    :style="item.content.style ?? undefined"
                    ><TextItemContent :item="item"
                /></span>
            </template>
        </Tooltip>
        <span v-if="isStandalone" class="fi-sr-only" role="status" aria-live="polite">{{ feedback ?? '' }}</span>
    </component>
</template>
