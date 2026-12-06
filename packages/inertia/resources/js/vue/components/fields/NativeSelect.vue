<script setup lang="ts">
import { computed } from 'vue'
import { groupOptions, type SelectOption, toStringValue } from '../../../core/select.ts'
import { plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * The select field as the native `<select>` (`native()`, and not searchable, multiple or with HTML labels).
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<string | number | Array<string | number> | null>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const groups = computed(() => [...groupOptions((p.value.options ?? []) as SelectOption[]).entries()])

const onChange = (event: Event) => {
    const previous = value.value
    const next = (event.target as HTMLSelectElement).value

    setValue(next === '' ? null : next)
    live.onChange(previous)
    live.onBlur()
}
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-select-wrp">
        <InputWrapper :node="node" class="fi-fo-select fi-fo-select-native">
            <select
                v-bind="accessibilityAttributes"
                :id="p.id"
                class="fi-select-input"
                :value="toStringValue(value) ?? ''"
                :autofocus="p.isAutofocused"
                :disabled="p.isDisabled"
                :required="p.isRequired && !p.isDisabled"
                @change="onChange"
            >
                <option v-if="p.canSelectPlaceholder" value="">{{ p.placeholder ?? '' }}</option>
                <option v-if="!p.canSelectPlaceholder && toStringValue(value) === null" value="" disabled>
                    {{ p.placeholder ?? '' }}
                </option>
                <template v-for="[group, options] in groups" :key="group ?? ''">
                    <template v-if="group === null">
                        <option v-for="option in options" :key="option.value" :value="option.value" :disabled="option.isDisabled">
                            {{ plainText(option.label) }}
                        </option>
                    </template>
                    <optgroup v-else :label="group">
                        <option v-for="option in options" :key="option.value" :value="option.value" :disabled="option.isDisabled">
                            {{ plainText(option.label) }}
                        </option>
                    </optgroup>
                </template>
            </select>
        </InputWrapper>
    </FieldWrapper>
</template>
