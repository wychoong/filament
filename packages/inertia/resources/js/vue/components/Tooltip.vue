<script setup lang="ts">
import {
    Tooltip as TooltipRoot,
    TooltipContent,
    TooltipTrigger,
} from '@ui-sdk/vue/tooltip'
import { computed } from 'vue'
import { isFilled } from '../../core/text.ts'
import type { Text } from '../../core/types.ts'
import TextContent from './TextContent.vue'

/**
 * Filament's tooltip, as `x-tooltip` renders it in Blade: a `tippy-box` with the page's theme around a
 * `tippy-content`, so the existing tooltip styles apply. UI SDK's `Tooltip` provides the behaviour (hover and focus,
 * Escape, positioning in the top layer, ARIA).
 *
 * The trigger is the `#trigger` slot, which receives the attributes to bind to its element (`props`), or nothing
 * when the tooltip is off. Without content, and unless it is opened by `open`, the trigger is rendered alone, or,
 * with `isAlwaysMounted` (for a trigger whose tooltip can open later, such as a copy message), kept as a trigger
 * whose tooltip is disabled, so the element is not replaced when it opens.
 */
const props = withDefaults(
    defineProps<{
        content: Text
        open?: boolean
        isAlwaysMounted?: boolean
    }>(),
    { open: undefined, isAlwaysMounted: false },
)

const isEnabled = computed(() => isFilled(props.content) || Boolean(props.open))

const theme = computed(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
)
</script>

<template>
    <slot v-if="!isEnabled && !isAlwaysMounted" name="trigger" :props="{}" />
    <TooltipRoot
        v-else
        :close-on-press="false"
        type="description"
        :disabled="!isEnabled"
        :open="open"
    >
        <TooltipTrigger>
            <template #render="{ props: triggerProps }">
                <slot
                    name="trigger"
                    :props="{ ...triggerProps, type: undefined }"
                />
            </template>
        </TooltipTrigger>
        <!-- Spans, since the trigger can be inside a cell's link or button, where only phrasing content is valid. -->
        <TooltipContent :side="'top'" :side-offset="8">
            <template #render="{ props: contentProps }">
                <span
                    v-bind="contentProps"
                    class="fi-tooltip tippy-box"
                    :data-theme="theme"
                    data-state="visible"
                >
                    <TextContent class="tippy-content" :text="content" />
                </span>
            </template>
        </TooltipContent>
    </TooltipRoot>
</template>
