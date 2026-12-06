<script lang="ts">
import type { Component as LoadedComponent } from 'vue'

let loadedCalendarPicker: LoadedComponent | null = null

/** Loads Filament's picker once, for every date-time picker on the page. */
function loadCalendarPicker(): Promise<LoadedComponent> {
    return import('./CalendarDateTimePicker.vue').then((module) => {
        loadedCalendarPicker = module.default

        return module.default
    })
}
</script>

<script setup lang="ts">
import { type Component, computed, shallowRef, watchEffect } from 'vue'
import { plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import LoadingDateTimePicker from './LoadingDateTimePicker.vue'
import {
    useAccessibilityAttributes,
    useInlineAffixes,
    useLiveUpdates,
} from './field.ts'

/**
 * The date, time or date and time picker: the browser's own input with `native()` (the default), or Filament's
 * picker with `native(false)`, rendered by `CalendarDateTimePicker.vue` in a chunk of its own (it needs dayjs and its
 * locales), with a disabled trigger in its place while the chunk loads.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)

const calendarPicker = shallowRef<Component | null>(loadedCalendarPicker)

watchEffect(() => {
    if (!p.value.isNative && !calendarPicker.value) {
        loadCalendarPicker().then((component) => {
            calendarPicker.value = component
        })
    }
})

const [value, setValue] = useFieldState<string | null>(
    () => props.node.statePath,
)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const affixes = useInlineAffixes(() => props.node)
const datalistOptions = computed<string[]>(() =>
    !p.value.isDisabled && !p.value.isReadOnly
        ? (p.value.datalistOptions ?? [])
        : [],
)

const onInput = (event: Event) => {
    const previous = value.value
    const next = (event.target as HTMLInputElement).value

    setValue(next === '' ? null : next)
    live.onChange(previous)
}
</script>

<template>
    <template v-if="!p.isNative">
        <component :is="calendarPicker" v-if="calendarPicker" :node="node" />
        <LoadingDateTimePicker v-else :node="node" />
    </template>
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
                :placeholder="
                    p.placeholder ? plainText(p.placeholder) : undefined
                "
                :readonly="p.isReadOnly"
                :required="p.isRequired && !p.isDisabled && !p.isReadOnly"
                :step="p.step ?? undefined"
                @input="onInput"
                @blur="live.onBlur"
            />
        </InputWrapper>

        <datalist v-if="datalistOptions.length > 0" :id="`${p.id}-list`">
            <option
                v-for="option in datalistOptions"
                :key="option"
                :value="option"
            />
        </datalist>
    </FieldWrapper>
</template>
