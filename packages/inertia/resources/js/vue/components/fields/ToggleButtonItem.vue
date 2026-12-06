<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import Tooltip from '../Tooltip.vue'

/**
 * One toggle button: its native input (unless it is a button with `aria-pressed`) and its label or button, with its
 * tooltip.
 */
defineProps<{
    option: Record<string, any>
    inputId: string
    name?: string
    isMultiple: boolean
    isRequired: boolean
    isToggleButton: boolean
    isAutofocused: boolean
    isSelected: boolean
    ariaLabel?: string
    accessibilityAttributes: Record<string, string | undefined>
    iconSize: string
    isLabelHidden: boolean
    onInputChange: (event: Event) => void
    onButtonClick: () => void
}>()
</script>

<template>
    <input
        v-if="!isToggleButton"
        v-bind="accessibilityAttributes"
        :id="inputId"
        :name="name"
        :type="isMultiple ? 'checkbox' : 'radio'"
        :value="option.value"
        :autofocus="isAutofocused"
        :disabled="option.isDisabled"
        :aria-label="ariaLabel"
        :required="!isMultiple && isRequired && !option.isDisabled"
        :checked="isSelected"
        class="fi-fo-toggle-buttons-input"
        @change="onInputChange"
    />
    <Tooltip :content="option.tooltip">
        <template #trigger="{ props: triggerProps }">
            <button
                v-if="isToggleButton"
                v-bind="triggerProps"
                :id="inputId"
                type="button"
                :autofocus="isAutofocused"
                :aria-pressed="isSelected ? 'true' : 'false'"
                :aria-disabled="option.isDisabled ? 'true' : undefined"
                :aria-label="ariaLabel"
                :aria-describedby="accessibilityAttributes['aria-describedby']"
                :disabled="option.isDisabled && !isFilled(option.tooltip)"
                :class="option.class ?? undefined"
                :style="option.style ?? undefined"
                @click="onButtonClick"
            >
                <Icon :icon="option.icon" :size="iconSize" />
                <TextContent v-if="!isLabelHidden" :text="option.label" />
            </button>
            <label
                v-else
                v-bind="triggerProps"
                :for="inputId"
                :aria-disabled="option.isDisabled ? 'true' : undefined"
                :aria-label="ariaLabel"
                :class="option.class ?? undefined"
                :style="option.style ?? undefined"
            >
                <Icon :icon="option.icon" :size="iconSize" />
                <TextContent v-if="!isLabelHidden" :text="option.label" />
            </label>
        </template>
    </Tooltip>
</template>
