<script setup lang="ts">
import { computed } from 'vue'
import { type ChoiceOption, isSameValue, selectedValues, withValue } from '../../../core/choice.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode, Text } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'
import ToggleButtonItem from './ToggleButtonItem.vue'

type ToggleButtonOption = ChoiceOption & { icon: string | null; tooltip: Text; class: string | null; style: string | null }

/**
 * Toggle buttons, with the markup of `ToggleButtons::toEmbeddedHtml()` (or the grouped variant, a `fi-btn-group`):
 * native radio or checkbox inputs with `fi-btn` labels, or, when one value can be unselected (not required and not
 * multiple), buttons with `aria-pressed`.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<unknown>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const options = computed<ToggleButtonOption[]>(() => p.value.options ?? [])
const isMultiple = computed(() => Boolean(p.value.isMultiple))
const isRequired = computed(() => Boolean(p.value.isRequired))
const isToggleButton = computed(() => !isMultiple.value && !isRequired.value)
const isGrouped = computed(() => Boolean(p.value.isGrouped))
const selected = computed(() => (isMultiple.value ? selectedValues(value.value) : []))

const isSelected = (option: ToggleButtonOption) =>
    isMultiple.value ? selected.value.includes(option.value) : isSameValue(value.value, option.value)

const update = (next: unknown) => {
    const previous = value.value

    setValue(next)
    live.onChange(previous)
    live.onBlur()
}

const onInputChange = (option: ToggleButtonOption, event: Event) =>
    update(
        isMultiple.value
            ? withValue(selected.value, option.value, (event.target as HTMLInputElement).checked)
            : option.value,
    )

const onButtonClick = (option: ToggleButtonOption) => {
    if (!option.isDisabled) {
        update(isSelected(option) ? null : option.value)
    }
}

const ariaLabel = (option: ToggleButtonOption) => (p.value.areButtonLabelsHidden ? plainText(option.label) : undefined)

const itemProps = (option: ToggleButtonOption, index: number) => ({
    option,
    inputId: `${p.value.id}-${option.value}`,
    name: isMultiple.value ? undefined : p.value.id,
    isMultiple: isMultiple.value,
    isRequired: isRequired.value,
    isToggleButton: isToggleButton.value,
    isAutofocused: index === 0 && Boolean(p.value.isAutofocused),
    isSelected: isSelected(option),
    ariaLabel: ariaLabel(option),
    accessibilityAttributes: accessibilityAttributes.value,
    iconSize: p.value.iconSize ?? 'md',
    isLabelHidden: Boolean(p.value.areButtonLabelsHidden),
    onInputChange: (event: Event) => onInputChange(option, event),
    onButtonClick: () => onButtonClick(option),
})
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-toggle-buttons-wrp" label-tag="div">
        <div
            :aria-describedby="accessibilityAttributes['aria-describedby']"
            :aria-invalid="!isMultiple && isRequired ? accessibilityAttributes['aria-invalid'] : undefined"
            :aria-labelledby="isFilled(p.label) ? `${p.id}-label` : undefined"
            :aria-required="!isMultiple && isRequired && !p.isDisabled ? 'true' : undefined"
            :role="!isMultiple && isRequired ? 'radiogroup' : 'group'"
            :class="[
                p.gridAttributes?.class,
                'fi-fo-toggle-buttons',
                { 'fi-btn-group': isGrouped, 'fi-inline': !isGrouped && p.isInline, 'fi-width-full': p.isFullWidth },
            ]"
            :style="p.gridAttributes?.style ?? undefined"
        >
            <template v-for="(option, index) in options" :key="option.value">
                <div v-if="!isGrouped" class="fi-fo-toggle-buttons-btn-ctn">
                    <ToggleButtonItem v-bind="itemProps(option, index)" />
                </div>
                <ToggleButtonItem v-else v-bind="itemProps(option, index)" />
            </template>
        </div>
    </FieldWrapper>
</template>
