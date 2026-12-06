<script setup lang="ts">
import { computed } from 'vue'
import type { SelectMethodCaller } from '../../../core/select.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState, useModalLevel, usePage } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import NativeSelect from './NativeSelect.vue'
import SelectControl from './SelectControl.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * The select field: the native `<select>` (`native()`, and not searchable, multiple or with HTML labels), or
 * Filament's JavaScript select (`SelectControl`).
 */
const props = defineProps<{ node: ComponentNode }>()

/** The methods of the select field that the browser calls through the page's `component` endpoint. */
const FIELD_METHODS = {
    searchResults: 'getSearchResultsForJs',
    optionLabel: 'getOptionLabel',
    optionLabels: 'getOptionLabelsForJs',
}

const page = usePage()
const nestingIndex = useModalLevel()
const [state, setState] = useFieldState<unknown>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)

const callMethod = computed<SelectMethodCaller | null>(() =>
    props.node.key
        ? (method, args, signal) =>
              page.callComponentMethod(props.node.key ?? '', method, args, nestingIndex, signal) as never
        : null,
)

const commit = (next: unknown) => {
    const previous = state.value

    setState(next)
    live.onChange(previous)
    live.onBlur()
}
</script>

<template>
    <NativeSelect v-if="node.props.isNative" :node="node" />
    <FieldWrapper v-else :node="node" class="fi-fo-select-wrp">
        <InputWrapper :node="node" class="fi-fo-select">
            <SelectControl
                :props="node.props"
                :state="state"
                :accessibility-attributes="accessibilityAttributes"
                :call-method="callMethod"
                :methods="FIELD_METHODS"
                @commit="commit"
            />
        </InputWrapper>
    </FieldWrapper>
</template>
