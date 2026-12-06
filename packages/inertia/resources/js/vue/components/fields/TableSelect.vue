<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { createTableSelect } from '../../../core/table-select.ts'
import type { ComponentNode, IconDefinition } from '../../../core/types.ts'
import { useFieldState, useModalLevel, usePage } from '../../context.ts'
import Table from '../table/Table.vue'
import type { TableNode } from '../table/types.ts'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

type TableSelectTable = TableNode & { icons?: Record<string, IconDefinition> }

/**
 * A table select (`TableSelect::toEmbeddedHtml()`): the field's table, rendered with the page table's component, whose
 * search, sort, filters, page and records per page are kept in the browser and sent with each request for the table
 * through the page's `component` endpoint (`createTableSelect()` in the shared core), so nothing goes in the URL. The
 * selection is the field's own state: a list for `multiple()`, at most `maxItems()` records, or one key. The table's
 * icons are merged into the page's icon map.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const page = usePage()
const nestingIndex = useModalLevel()
const [state, setState] = useFieldState<unknown>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const table = shallowRef<TableSelectTable | null>(p.value.table ?? null)

const tableSelect = createTableSelect<TableSelectTable>({
    callMethod: (method, args, signal) =>
        page.callComponentMethod<TableSelectTable | null>(
            props.node.key ?? '',
            method,
            args,
            nestingIndex,
            signal,
        ),
    onTable: (next) => {
        table.value = next
    },
})

// A page response re-renders the field with its default table state; the state typed here is kept.
watch(
    () => p.value.table,
    (next) => {
        if (!tableSelect.hasOwnState()) {
            table.value = next ?? null
        }
    },
)

watch(
    () => table.value?.icons,
    (icons) => {
        if (icons) {
            page.addIcons(icons)
        }
    },
    { immediate: true },
)

const controller = computed(() =>
    tableSelect.controller({
        state: state.value,
        setState: (next) => {
            const previous = state.value

            setState(next)
            live.onChange(previous)
        },
        isMultiple: Boolean(p.value.isMultiple),
        maxItems: p.value.maxItems ?? null,
        isDisabled: Boolean(p.value.isDisabled),
    }),
)
</script>

<template>
    <FieldWrapper v-if="table" :node="node" label-tag="div">
        <div
            :id="p.id"
            role="group"
            :aria-labelledby="`${p.id}-label`"
            :aria-describedby="accessibilityAttributes['aria-describedby']"
            :class="p.extraAttributes?.class ?? undefined"
            :style="p.extraAttributes?.style ?? undefined"
        >
            <Table :table="table" :controller="controller" />
        </div>
    </FieldWrapper>
</template>
