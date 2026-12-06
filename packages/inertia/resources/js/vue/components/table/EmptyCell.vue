<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import type { HtmlAttributes, Text } from '../../../core/types.ts'
import TextContent from '../TextContent.vue'
import Tooltip from '../Tooltip.vue'

/**
 * The empty state of a column's cell: its placeholder, with the column's empty tooltip.
 */
defineProps<{
    props: { classPrefix?: string; attributes: HtmlAttributes; placeholder: Text; emptyTooltip: Text }
}>()
</script>

<template>
    <Tooltip :content="props.emptyTooltip">
        <template #trigger="{ props: triggerProps }">
            <div v-bind="triggerProps" :class="props.attributes?.class" :style="props.attributes?.style ?? undefined">
                <TextContent
                    v-if="isFilled(props.placeholder)"
                    tag="p"
                    :class="`${props.classPrefix ?? 'fi-ta'}-placeholder`"
                    :text="props.placeholder"
                />
            </div>
        </template>
    </Tooltip>
</template>
