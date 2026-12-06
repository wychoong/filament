<script setup lang="ts">
import type { HtmlAttributes } from '../../../core/types.ts'
import Icon from '../Icon.vue'

/** A text input column's prefix or suffix: an icon and a label, as the input wrapper renders them. */
defineProps<{
    side: 'prefix' | 'suffix'
    icon: string | null
    iconAttributes: HtmlAttributes
    label: string | null
    isInline: boolean
}>()
</script>

<template>
    <div
        v-if="(icon || label) && side === 'prefix'"
        :class="[
            'fi-input-wrp-prefix fi-input-wrp-prefix-has-content',
            {
                'fi-inline': isInline,
                'fi-input-wrp-prefix-has-label': Boolean(label),
            },
        ]"
    >
        <Icon
            v-if="icon"
            :icon="icon"
            :class="iconAttributes.class"
            :style="iconAttributes.style ?? undefined"
        />
        <span v-if="label" class="fi-input-wrp-label">{{ label }}</span>
    </div>
    <div
        v-else-if="icon || label"
        :class="[
            'fi-input-wrp-suffix',
            {
                'fi-inline': isInline,
                'fi-input-wrp-suffix-has-label': Boolean(label),
            },
        ]"
    >
        <span v-if="label" class="fi-input-wrp-label">{{ label }}</span>
        <Icon
            v-if="icon"
            :icon="icon"
            :class="iconAttributes.class"
            :style="iconAttributes.style ?? undefined"
        />
    </div>
</template>
