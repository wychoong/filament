<script setup lang="ts">
import { computed } from 'vue'
import { plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import MissingView from '../MissingView.vue'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import { useAccessibilityAttributes, useInlineAffixes, useLiveUpdates } from './field.ts'

/**
 * The date, time or date and time picker: the browser's own input with `native()` (the default). Filament's own
 * picker (`native(false)`: calendar, month and year, time inputs) is not in the Vue front end yet.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<string | null>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const affixes = useInlineAffixes(() => props.node)
const datalistOptions = computed<string[]>(() =>
    !p.value.isDisabled && !p.value.isReadOnly ? (p.value.datalistOptions ?? []) : [],
)

const onInput = (event: Event) => {
    const previous = value.value
    const next = (event.target as HTMLInputElement).value

    setValue(next === '' ? null : next)
    live.onChange(previous)
}
</script>

<template>
    <MissingView v-if="!p.isNative" view="filament-forms::components.date-time-picker (native(false))" />
    <FieldWrapper v-else :node="node">
        <InputWrapper :node="node" class="fi-fo-date-time-picker">
            <input
                v-bind="accessibilityAttributes"
                :id="p.id"
                :type="p.type"
                :class="[
                    'fi-input',
                    {
                        'fi-input-has-inline-prefix': affixes.hasInlinePrefix,
                        'fi-input-has-inline-suffix': affixes.hasInlineSuffix,
                    },
                ]"
                :value="value ?? ''"
                :autofocus="p.isAutofocused"
                :disabled="p.isDisabled"
                :list="datalistOptions.length ? `${p.id}-list` : undefined"
                :max="p.maxDate ?? undefined"
                :min="p.minDate ?? undefined"
                :placeholder="p.placeholder ? plainText(p.placeholder) : undefined"
                :readonly="p.isReadOnly"
                :required="p.isRequired && !p.isDisabled && !p.isReadOnly"
                :step="p.step ?? undefined"
                @input="onInput"
                @blur="live.onBlur"
            />
        </InputWrapper>

        <datalist v-if="datalistOptions.length > 0" :id="`${p.id}-list`">
            <option v-for="option in datalistOptions" :key="option" :value="option" />
        </datalist>
    </FieldWrapper>
</template>
