<script setup lang="ts">
import { computed } from 'vue'
import { type ChoiceOption, isSameValue } from '../../../core/choice.ts'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError, useFieldState } from '../../context.ts'
import TextContent from '../TextContent.vue'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * Radio buttons, with the markup of `Radio::toEmbeddedHtml()`: native radio inputs in a `radiogroup`, laid out in
 * the field's grid columns (or inline).
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<unknown>(() => props.node.statePath)
const error = useFieldError(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const options = computed<ChoiceOption[]>(() => p.value.options ?? [])

const choose = (option: ChoiceOption) => {
    const previous = value.value

    setValue(option.value)
    live.onChange(previous)
    live.onBlur()
}
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <div
            v-bind="accessibilityAttributes"
            role="radiogroup"
            :aria-labelledby="isFilled(p.label) ? `${p.id}-label` : undefined"
            :aria-required="p.isRequired && !p.isDisabled ? 'true' : undefined"
            :class="[p.gridAttributes?.class, 'fi-fo-radio', { 'fi-inline': p.isInline }]"
            :style="p.gridAttributes?.style ?? undefined"
        >
            <label v-for="(option, index) in options" :key="option.value" class="fi-fo-radio-label">
                <input
                    v-bind="accessibilityAttributes"
                    :id="`${p.id}-${option.value}`"
                    type="radio"
                    :name="p.id"
                    :value="option.value"
                    :checked="isSameValue(value, option.value)"
                    :autofocus="index === 0 && p.isAutofocused"
                    :disabled="p.isDisabled || option.isDisabled"
                    :required="p.isRequired && !p.isDisabled && !option.isDisabled"
                    :class="['fi-radio-input', error ? 'fi-invalid' : 'fi-valid']"
                    @change="choose(option)"
                />
                <div class="fi-fo-radio-label-text">
                    <TextContent tag="p" :text="option.label" />
                    <TextContent
                        v-if="isFilled(option.description)"
                        tag="p"
                        class="fi-fo-radio-label-description"
                        :text="option.description"
                    />
                </div>
            </label>
        </div>
    </FieldWrapper>
</template>
