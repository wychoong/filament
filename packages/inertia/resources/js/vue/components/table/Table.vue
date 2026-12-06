<script setup lang="ts">
import { router } from '@inertiajs/core'
import { computed, provide } from 'vue'
import { isFilled } from '../../../core/text.ts'
import { pluralize } from '../../../core/table.ts'
import {
    createTableNavigation,
    isEveryKeySelected,
    limitSelection,
    type TableController,
    toggleKey,
    togglePageKeys,
} from '../../../core/table-client.ts'
import { usePage } from '../../context.ts'
import Action from '../actions/Action.vue'
import MissingView from '../MissingView.vue'
import TextContent from '../TextContent.vue'
import Cell from './Cell.vue'
import ColumnGroupsRow from './ColumnGroupsRow.vue'
import ColumnHeader from './ColumnHeader.vue'
import EmptyState from './EmptyState.vue'
import FiltersDropdown from './FiltersDropdown.vue'
import FiltersScope from './FiltersScope.vue'
import Pagination from './Pagination.vue'
import SearchField from './SearchField.vue'
import SummaryRow from './SummaryRow.vue'
import { TABLE_CONTEXT } from './table-context.ts'
import type { TableNode } from './types.ts'

/**
 * A table with the same markup as `Table::toHtml()`. Search, sort, filters and pagination live in the query string;
 * changing them reloads only the `table` prop (`createTableNavigation()` in the shared core). A table given a
 * `controller` takes its state and selection from it instead, and never touches the URL.
 *
 * Not in the Vue front end yet: record grouping (group headers), the column manager, columns layouts and
 * reordering; a table using one shows the placeholder naming it.
 */
const props = withDefaults(
    defineProps<{
        table: TableNode
        /**
         * Whether the table is embedded in the page's content (a relation manager's or a widget's): changing its
         * state reloads the page's content, and its filters form has a store of its own.
         */
        isEmbedded?: boolean
        controller?: TableController | null
    }>(),
    { isEmbedded: false, controller: null },
)

const page = usePage()

const maxSelectable = computed(() => props.controller?.maxSelectable ?? null)
const selected = computed(
    () => (props.controller?.selected ?? page.selectedTableRecords) as string[],
)

const setSelected = (keys: string[]) => {
    if (!props.controller) {
        page.setSelectedTableRecords(keys)

        return
    }

    if (props.controller.isSelectionDisabled) {
        return
    }

    props.controller.setSelected(
        limitSelection(keys, selected.value, maxSelectable.value),
    )
}

const navigation = createTableNavigation({
    router,
    getPageParameter: () => props.table.queryString.page,
    isEmbedded: props.isEmbedded,
    getController: () => props.controller,
    reloadPage: (url, onFinish) => page.reloadPage(url, onFinish),
})

provide(TABLE_CONTEXT, {
    get host() {
        return props.table.host ?? {}
    },
    reload: navigation.reload,
})

const parameter = (name: keyof TableNode['queryString'], fallback: string) =>
    props.table.queryString[name] ?? fallback

const selectableKeys = computed(() =>
    props.table.records
        .filter((record) => record.isSelectable)
        .map((record) => record.key),
)
const isPageSelected = computed(() =>
    isEveryKeySelected(selected.value, selectableKeys.value),
)
const isSelectionEnabled = computed(
    () => Boolean(props.controller) || props.table.selection.isEnabled,
)
const hasPageCheckbox = computed(
    () => !(props.controller && maxSelectable.value !== null),
)

const unsupported = computed(() =>
    [
        props.table.grouping ? 'table record grouping' : null,
        props.table.columnManager ? 'table column manager' : null,
        props.table.columnsLayout ? 'table columns layout' : null,
        props.table.reordering ? 'table reordering' : null,
    ].filter((name): name is string => name !== null),
)

const hasHeaderToolbar = computed(
    () =>
        (isSelectionEnabled.value && props.table.bulkActions.length > 0) ||
        props.table.search.isSearchable ||
        props.table.filters !== null ||
        unsupported.value.length > 0,
)
const headerActions = computed(() => props.table.headerActions ?? [])
const hasHeading = computed(
    () =>
        isFilled(props.table.heading) ||
        isFilled(props.table.description) ||
        headerActions.value.length > 0,
)
const records = computed(() =>
    props.table.columnsLayout ? [] : props.table.records,
)
const hasRecords = computed(() => props.table.records.length > 0)
const selectedCountLabel = computed(() =>
    pluralize(props.table.selection.selectedCountLabel, selected.value.length, {
        count: new Intl.NumberFormat(props.table.selection.locale).format(
            selected.value.length,
        ),
    }),
)
</script>

<template>
    <div class="fi-ta">
        <div
            :class="[
                'fi-ta-ctn',
                {
                    'fi-ta-ctn-with-header': hasHeading || hasHeaderToolbar,
                    'fi-ta-ctn-with-footer': table.pagination !== null,
                },
            ]"
        >
            <div class="fi-ta-main">
                <div v-if="hasHeading" class="fi-ta-header">
                    <div>
                        <TextContent
                            v-if="isFilled(table.heading)"
                            tag="h3"
                            class="fi-ta-header-heading"
                            :text="table.heading"
                        />
                        <TextContent
                            v-if="isFilled(table.description)"
                            tag="p"
                            class="fi-ta-header-description"
                            :text="table.description"
                        />
                    </div>

                    <div
                        v-if="headerActions.length > 0"
                        class="fi-ta-actions fi-align-start fi-wrapped"
                    >
                        <Action
                            v-for="(action, index) in headerActions"
                            :key="action.key ?? index"
                            :node="action"
                        />
                    </div>
                </div>

                <div v-if="hasHeaderToolbar" class="fi-ta-header-ctn">
                    <div class="fi-ta-header-toolbar">
                        <div class="fi-ta-actions fi-align-start fi-wrapped">
                            <template v-if="selected.length > 0">
                                <Action
                                    v-for="action in table.bulkActions"
                                    :key="action.key ?? action.type"
                                    :node="action"
                                />
                            </template>
                            <MissingView
                                v-for="name in unsupported"
                                :key="name"
                                :view="name"
                            />
                        </div>

                        <div>
                            <SearchField
                                v-if="table.search.isSearchable"
                                :search="table.search"
                                @search="
                                    (value) =>
                                        navigation.visit({
                                            [parameter('search', 'search')]:
                                                value || null,
                                        })
                                "
                            />

                            <FiltersScope
                                v-if="table.filters"
                                :filters="table.filters"
                                :is-scoped="isEmbedded || Boolean(controller)"
                            >
                                <FiltersDropdown
                                    :filters="table.filters"
                                    @apply="
                                        (state) =>
                                            navigation.visit({
                                                [parameter(
                                                    'filters',
                                                    'filters',
                                                )]: state as never,
                                            })
                                    "
                                />
                            </FiltersScope>
                        </div>
                    </div>
                </div>

                <div
                    v-if="selected.length > 0"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    class="fi-ta-selection-indicator"
                >
                    <div>
                        <span>{{ selectedCountLabel }}</span>
                    </div>
                    <div>
                        <div class="fi-ta-selection-indicator-actions-ctn">
                            <button
                                type="button"
                                :class="table.selection.deselectAllClass"
                                @click="setSelected([])"
                            >
                                <span class="fi-link-label">{{
                                    table.selection.deselectAllLabel
                                }}</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div class="fi-ta-content-ctn fi-fixed-positioning-context">
                    <table
                        v-if="hasRecords"
                        :aria-label="table.accessibleLabel"
                        class="fi-ta-table"
                    >
                        <thead>
                            <ColumnGroupsRow
                                v-if="table.columnGroups"
                                :cells="table.columnGroups"
                                :has-selection="isSelectionEnabled"
                                :has-record-actions="table.hasRecordActions"
                            />
                            <tr>
                                <th
                                    v-if="isSelectionEnabled"
                                    scope="col"
                                    class="fi-ta-cell fi-ta-selection-cell"
                                >
                                    <input
                                        v-if="hasPageCheckbox"
                                        type="checkbox"
                                        autocomplete="off"
                                        :aria-label="
                                            table.selection.pageCheckboxLabel
                                        "
                                        class="fi-ta-page-checkbox fi-checkbox-input"
                                        :checked="isPageSelected"
                                        @change="
                                            setSelected(
                                                togglePageKeys(
                                                    selected,
                                                    selectableKeys,
                                                ),
                                            )
                                        "
                                    />
                                </th>

                                <ColumnHeader
                                    v-for="column in table.columns"
                                    :key="column.name"
                                    :column="column"
                                    :icons="table.iconKeys"
                                    @sort="
                                        (sort) =>
                                            navigation.visit({
                                                [parameter('sort', 'sort')]:
                                                    sort,
                                            })
                                    "
                                />

                                <template v-if="table.hasRecordActions">
                                    <TextContent
                                        v-if="
                                            isFilled(
                                                table.recordActionsColumnLabel,
                                            )
                                        "
                                        tag="th"
                                        scope="col"
                                        class="fi-ta-header-cell"
                                        :text="table.recordActionsColumnLabel"
                                    />
                                    <th
                                        v-else
                                        scope="col"
                                        :aria-label="
                                            table.recordActionsColumnAccessibleLabel
                                        "
                                        class="fi-ta-actions-header-cell fi-ta-empty-header-cell"
                                    />
                                </template>
                            </tr>
                        </thead>

                        <tbody class="fi-ta-records">
                            <template
                                v-for="record in records"
                                :key="record.key"
                            >
                                <SummaryRow
                                    v-if="record.groupSummaryBefore"
                                    :row="record.groupSummaryBefore"
                                    :has-selection="isSelectionEnabled"
                                    :has-record-actions="table.hasRecordActions"
                                />
                                <tr
                                    :class="[
                                        record.class,
                                        {
                                            'fi-selected': selected.includes(
                                                record.key,
                                            ),
                                        },
                                    ]"
                                >
                                    <td
                                        v-if="isSelectionEnabled"
                                        class="fi-ta-cell fi-ta-selection-cell"
                                    >
                                        <input
                                            v-if="record.isSelectable"
                                            type="checkbox"
                                            autocomplete="off"
                                            :aria-label="record.checkboxLabel"
                                            :value="record.key"
                                            class="fi-ta-record-checkbox fi-checkbox-input"
                                            :disabled="
                                                Boolean(
                                                    controller?.isSelectionDisabled,
                                                )
                                            "
                                            :checked="
                                                selected.includes(record.key)
                                            "
                                            @change="
                                                setSelected(
                                                    toggleKey(
                                                        selected,
                                                        record.key,
                                                    ),
                                                )
                                            "
                                        />
                                    </td>

                                    <td
                                        v-for="(cell, index) in record.cells"
                                        :key="cell.name"
                                        :class="cell.class ?? undefined"
                                        :style="cell.style ?? undefined"
                                    >
                                        <Cell
                                            :cell="cell"
                                            :column="table.columns[index]"
                                        />
                                    </td>

                                    <td
                                        v-if="table.hasRecordActions"
                                        class="fi-ta-cell"
                                    >
                                        <div
                                            :class="[
                                                'fi-ta-actions',
                                                table.recordActionsAlignment,
                                            ]"
                                        >
                                            <Action
                                                v-for="action in record.actions"
                                                :key="action.key ?? action.type"
                                                :node="action"
                                            />
                                        </div>
                                    </td>
                                </tr>
                            </template>
                            <SummaryRow
                                v-for="(row, index) in table.summaryRows ?? []"
                                :key="`summary-${index}`"
                                :row="row"
                                :has-selection="isSelectionEnabled"
                                :has-record-actions="table.hasRecordActions"
                            />
                        </tbody>
                    </table>
                    <EmptyState v-else :empty-state="table.emptyState" />
                </div>

                <Pagination
                    v-if="table.pagination"
                    :pagination="table.pagination"
                    :icons="table.iconKeys"
                    @page="
                        (value) =>
                            navigation.visit(
                                {
                                    [table.queryString.page]:
                                        value > 1 ? value : null,
                                },
                                false,
                            )
                    "
                    @per-page="
                        (value) =>
                            navigation.visit({
                                [parameter('perPage', 'perPage')]: value,
                            })
                    "
                />
            </div>
        </div>
    </div>
</template>
