<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError, useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<boolean | null>(() => props.node.statePath)
const error = useFieldError(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)

const onChange = (event: Event) => {
    const previous = value.value

    setValue((event.target as HTMLInputElement).checked)
    live.onChange(previous)
    live.onBlur()
}
</script>

<template>
    <FieldWrapper :node="node">
        <template v-if="p.isInline" #labelPrefix>
            <input
                v-bind="accessibilityAttributes"
                :id="p.id"
                type="checkbox"
                :class="['fi-checkbox-input', error ? 'fi-invalid' : 'fi-valid']"
                :checked="Boolean(value)"
                :autofocus="p.isAutofocused"
                :disabled="p.isDisabled"
                :required="p.isRequired && !p.isDisabled"
                @change="onChange"
            />
        </template>
        <input
            v-if="!p.isInline"
            v-bind="accessibilityAttributes"
            :id="p.id"
            type="checkbox"
            :class="['fi-checkbox-input', error ? 'fi-invalid' : 'fi-valid']"
            :checked="Boolean(value)"
            :autofocus="p.isAutofocused"
            :disabled="p.isDisabled"
            :required="p.isRequired && !p.isDisabled"
            @change="onChange"
        />
    </FieldWrapper>
</template>
