<script setup lang="ts">
import { computed } from 'vue'
import {
    callColumnMethod,
    type EditableCellProps,
    SELECT_COLUMN_METHODS,
    selectColumnOptionLabels,
} from '../../../core/editable-cell.ts'
import { fromJsOptions } from '../../../core/select.ts'
import type { ComponentNode } from '../../../core/types.ts'
import SelectControl from '../fields/SelectControl.vue'
import Tooltip from '../Tooltip.vue'
import EditableFeedback from './EditableFeedback.vue'
import { useTable } from './table-context.ts'
import { useEditableCell } from './use-editable-cell.ts'

type SelectOption = { value: string; label: string; isDisabled: boolean }

/**
 * A `SelectColumn` cell inside Filament's input wrapper, saving when the selection changes: a native select, or, for a
 * searchable (or `native(false)`) column, Filament's JavaScript select (`SelectControl`, the select field's control),
 * whose server search results and missing labels come from the column's exposed methods through the page's
 * `column-method` endpoint.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(
    () =>
        props.node.props as EditableCellProps & {
            isNative?: boolean
            options: Array<
                SelectOption | { label: string; options: SelectOption[] }
            >
            canSelectPlaceholder: boolean
            placeholder: string | null
            [key: string]: any
        },
)
const table = useTable()
const cell = useEditableCell(() => p.value)
const isHtmlAllowed = computed(() => Boolean(p.value.isHtmlAllowed))
const nativeValue = computed(() => {
    const state = cell.current.value.state

    return state === null || state === undefined ? '' : String(state)
})
const jsValue = computed(() =>
    nativeValue.value === '' ? null : nativeValue.value,
)
const controlProps = computed(() => ({
    ...p.value,
    isDisabled: cell.isDisabled.value,
    isMultiple: false,
    isRequired: false,
    options: fromJsOptions(p.value.jsOptions ?? [], isHtmlAllowed.value),
    optionLabels: selectColumnOptionLabels(
        jsValue.value,
        p.value.optionLabel,
        isHtmlAllowed.value,
    ),
}))

const callMethod = <T,>(
    method: string,
    args: Record<string, unknown>,
    signal: AbortSignal,
) => callColumnMethod<T>(p.value, table.host, method, args, signal)
</script>

<template>
    <div
        :class="p.attributes.class ?? undefined"
        :style="p.attributes.style ?? undefined"
    >
        <div
            :class="[
                'fi-input-wrp',
                {
                    'fi-disabled': cell.isDisabled.value,
                    'fi-invalid': cell.current.value.error !== undefined,
                },
            ]"
            @click.stop
        >
            <Tooltip :content="cell.tooltip.value">
                <template #trigger="{ props: triggerProps }">
                    <div v-if="p.isNative === false" v-bind="triggerProps">
                        <SelectControl
                            :props="controlProps"
                            :state="jsValue"
                            :accessibility-attributes="cell.accessibility.value"
                            :call-method="callMethod"
                            :methods="SELECT_COLUMN_METHODS"
                            @commit="(next) => cell.save(next ?? '')"
                        />
                    </div>
                    <select
                        v-else
                        v-bind="{
                            ...triggerProps,
                            ...cell.accessibility.value,
                        }"
                        :class="p.inputAttributes?.class ?? undefined"
                        :style="p.inputAttributes?.style ?? undefined"
                        :disabled="cell.isDisabled.value"
                        :value="nativeValue"
                        @change="
                            cell.save(
                                ($event.target as HTMLSelectElement).value,
                            )
                        "
                    >
                        <option
                            v-if="p.canSelectPlaceholder || nativeValue === ''"
                            value=""
                        >
                            {{ p.placeholder }}
                        </option>
                        <template
                            v-for="entry in p.options"
                            :key="
                                'options' in entry
                                    ? `group-${entry.label}`
                                    : entry.value
                            "
                        >
                            <optgroup
                                v-if="'options' in entry"
                                :label="entry.label"
                            >
                                <option
                                    v-for="option in entry.options"
                                    :key="option.value"
                                    :value="option.value"
                                    :disabled="option.isDisabled"
                                >
                                    {{ option.label }}
                                </option>
                            </optgroup>
                            <option
                                v-else
                                :value="entry.value"
                                :disabled="entry.isDisabled"
                            >
                                {{ entry.label }}
                            </option>
                        </template>
                    </select>
                </template>
            </Tooltip>
        </div>

        <EditableFeedback
            :state="cell.current.value"
            :error-id="cell.errorId"
        />
    </div>
</template>
