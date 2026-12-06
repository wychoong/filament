<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
    emptyKeyValueRow,
    keyValueRows,
    type KeyValueRow,
    moveItem,
    reorderingMessage,
    rowsFromState,
    stateFromRows,
    withoutKeyValueRow,
} from '../../../core/fields.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import Action from '../actions/Action.vue'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * A key-value field, with the markup of `KeyValue::toEmbeddedHtml()`: a table of key and value inputs, the
 * component's add, delete and reorder actions (run in the browser, as Alpine runs them), and the hidden move up /
 * move down buttons of reorderable rows.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<unknown>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const rows = ref<KeyValueRow[]>(keyValueRows(state.value))
const status = ref('')
const isDisabled = computed(() => Boolean(p.value.isDisabled))
let lastWrittenState = JSON.stringify(stateFromRows(rowsFromState(state.value)))

// State set from elsewhere (a hook, a reset) replaces the rows; the rows' own writes do not.
watch(state, (next) => {
    const serialised = JSON.stringify(stateFromRows(rowsFromState(next)))

    if (serialised === lastWrittenState) {
        return
    }

    lastWrittenState = serialised
    rows.value = keyValueRows(next)
})

function update(nextRows: KeyValueRow[]): void {
    const previous = state.value
    const nextState = stateFromRows(nextRows)

    rows.value = nextRows
    lastWrittenState = JSON.stringify(nextState)
    setState(nextState)
    live.onChange(previous)
}

const rowLabel = (row: KeyValueRow | undefined) =>
    row?.key || String(p.value.reordering?.row ?? '')

function move(from: number, to: number): void {
    if (to < 0 || to >= rows.value.length) {
        return
    }

    const moved = rows.value[from]

    update(moveItem(rows.value, from, to))

    if (p.value.reordering) {
        status.value = reorderingMessage(
            p.value.reordering.moved,
            rowLabel(moved),
            to + 1,
            rows.value.length,
        )
    }
}

function edit(id: number, part: 'key' | 'value', event: Event): void {
    const text = (event.target as HTMLInputElement).value

    update(
        rows.value.map((row) =>
            row.id === id ? { ...row, [part]: text } : row,
        ),
    )
}
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-key-value-wrp" label-tag="div">
        <InputWrapper :node="node" class="fi-fo-key-value">
            <div
                role="group"
                :aria-describedby="accessibilityAttributes['aria-describedby']"
                :aria-labelledby="`${p.id}-label`"
                class="fi-fo-key-value-table-ctn"
            >
                <table
                    :aria-labelledby="`${p.id}-label`"
                    :id="p.id"
                    class="fi-fo-key-value-table"
                >
                    <thead>
                        <tr>
                            <th
                                v-if="p.isReorderable && rows.length > 0"
                                scope="col"
                                class="fi-has-action"
                            >
                                <span class="fi-sr-only">{{
                                    p.reorderColumnLabel
                                }}</span>
                            </th>
                            <th scope="col">{{ p.keyLabel }}</th>
                            <th scope="col">{{ p.valueLabel }}</th>
                            <th
                                v-if="p.deleteAction && rows.length > 0"
                                scope="col"
                                class="fi-has-action"
                            >
                                <span class="fi-sr-only">{{
                                    p.actionsColumnLabel
                                }}</span>
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr v-for="(row, index) in rows" :key="row.id">
                            <td v-if="p.isReorderable" class="fi-has-action">
                                <div
                                    class="fi-fo-key-value-table-row-sortable-handle"
                                >
                                    <Action
                                        :node="p.reorderAction"
                                        :click-handler="() => {}"
                                        tabindex="-1"
                                    />
                                </div>
                                <div class="fi-sr-only">
                                    <button
                                        type="button"
                                        tabindex="-1"
                                        data-reorder-direction="up"
                                        :disabled="index === 0"
                                        @click="move(index, index - 1)"
                                    >
                                        {{ p.moveUpLabel }}
                                    </button>
                                    <button
                                        type="button"
                                        tabindex="-1"
                                        data-reorder-direction="down"
                                        :disabled="index === rows.length - 1"
                                        @click="move(index, index + 1)"
                                    >
                                        {{ p.moveDownLabel }}
                                    </button>
                                </div>
                            </td>

                            <td>
                                <input
                                    :aria-label="p.keyLabel"
                                    :disabled="!p.canEditKeys || isDisabled"
                                    :placeholder="p.keyPlaceholder ?? undefined"
                                    type="text"
                                    :value="row.key"
                                    class="fi-input"
                                    @input="edit(row.id, 'key', $event)"
                                    @blur="live.onBlur"
                                />
                            </td>

                            <td>
                                <input
                                    :aria-label="p.valueLabel"
                                    :disabled="!p.canEditValues || isDisabled"
                                    :placeholder="
                                        p.valuePlaceholder ?? undefined
                                    "
                                    type="text"
                                    :value="row.value"
                                    class="fi-input"
                                    @input="edit(row.id, 'value', $event)"
                                    @blur="live.onBlur"
                                />
                            </td>

                            <td v-if="p.deleteAction" class="fi-has-action">
                                <div>
                                    <Action
                                        :node="p.deleteAction"
                                        :click-handler="
                                            () =>
                                                update(
                                                    withoutKeyValueRow(
                                                        rows,
                                                        row.id,
                                                    ),
                                                )
                                        "
                                    />
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <span
                    v-if="p.isReorderable"
                    class="fi-sr-only"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    {{ status }}
                </span>

                <div v-if="p.addAction" class="fi-fo-key-value-add-action-ctn">
                    <Action
                        :node="p.addAction"
                        :click-handler="
                            () => (rows = [...rows, emptyKeyValueRow()])
                        "
                    />
                </div>
            </div>
        </InputWrapper>
    </FieldWrapper>
</template>
