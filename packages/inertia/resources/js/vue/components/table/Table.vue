<script setup lang="ts">
import { router } from '@inertiajs/core'
import { computed, provide } from 'vue'
import { isFilled } from '../../../core/text.ts'
import { pluralize } from '../../../core/table.ts'
import type { LayoutRecordNode } from '../../../core/table-layout.ts'
import type { GroupHeaderNode } from '../../../core/table-structure.ts'
import {
    createTableNavigation,
    isEveryKeySelected,
    limitSelection,
    type TableController,
    toggleKey,
    togglePageKeys,
} from '../../../core/table-client.ts'
import { usePage } from '../../context.ts'
import { SortableItem, SortableList } from '../../sortable.ts'
import Action from '../actions/Action.vue'
import TextContent from '../TextContent.vue'
import Cell from './Cell.vue'
import ColumnGroupsRow from './ColumnGroupsRow.vue'
import ColumnHeader from './ColumnHeader.vue'
import ColumnManager from './ColumnManager.vue'
import ContentHeader from './ContentHeader.vue'
import EmptyState from './EmptyState.vue'
import FiltersDropdown from './FiltersDropdown.vue'
import FiltersScope from './FiltersScope.vue'
import GridRecords from './GridRecords.vue'
import GroupCheckbox from './GroupCheckbox.vue'
import GroupHeaderRow from './GroupHeaderRow.vue'
import GroupingSettings from './GroupingSettings.vue'
import Pagination from './Pagination.vue'
import ReorderControls from './ReorderControls.vue'
import SearchField from './SearchField.vue'
import SummaryRow from './SummaryRow.vue'
import { TABLE_CONTEXT } from './table-context.ts'
import type { TableNode } from './types.ts'
import { useCollapsedGroups } from './use-collapsed-groups.ts'
import { useRecordReordering } from './use-record-reordering.ts'

/**
 * A table with the same markup as `Table::toHtml()`. Search, sort, filters, grouping, reordering mode and pagination
 * live in the query string; changing them reloads only the `table` prop (`createTableNavigation()` in the shared
 * core). A table given a `controller` takes its state and selection from it instead, and never touches the URL.
 * Records are rows, or cards when the table has a columns layout.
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

const reordering = computed(() => props.table.reordering ?? null)
const isReordering = computed(() => Boolean(reordering.value?.isReordering))
const reorder = useRecordReordering(() => ({
    reordering: reordering.value,
    records: props.table.records,
    host: props.table.host ?? {},
    reorderUrl: props.table.reorderUrl,
    reload: navigation.reload,
}))
const records = computed(() => reorder.orderedRecords.value)

const toggleReordering = () =>
    navigation.visit({
        [parameter('reordering', 'reordering')]: isReordering.value ? null : 1,
    })

const selectableKeys = computed(() =>
    props.table.records
        .filter((record) => record.isSelectable)
        .map((record) => record.key),
)
const isPageSelected = computed(() =>
    isEveryKeySelected(selected.value, selectableKeys.value),
)
// While reordering, records are neither selected nor acted on, as in Blade.
const isSelectionEnabled = computed(
    () =>
        (Boolean(props.controller) || props.table.selection.isEnabled) &&
        !isReordering.value,
)
const hasRecordActions = computed(
    () => props.table.hasRecordActions && !isReordering.value,
)
const hasPageCheckbox = computed(
    () => !(props.controller && maxSelectable.value !== null),
)

const grouping = computed(() => props.table.grouping ?? null)
const collapsedGroups = useCollapsedGroups(
    () => grouping.value,
    () => props.table.records.map((record) => record.groupTitle ?? null),
)
const hasGroupCheckbox = (header: GroupHeaderNode | null | undefined) =>
    isSelectionEnabled.value && Boolean(header?.checkbox)

const hasHeaderToolbar = computed(
    () =>
        (isSelectionEnabled.value && props.table.bulkActions.length > 0) ||
        props.table.search.isSearchable ||
        props.table.filters !== null ||
        Boolean(grouping.value?.isSettingsVisible) ||
        Boolean(props.table.columnManager) ||
        reordering.value !== null,
)
const headerActions = computed(() => props.table.headerActions ?? [])
const hasHeading = computed(
    () =>
        isFilled(props.table.heading) ||
        isFilled(props.table.description) ||
        headerActions.value.length > 0,
)
const rowColumnsCount = computed(
    () => props.table.columns.length + (hasRecordActions.value ? 1 : 0),
)
const hasRecords = computed(() => props.table.records.length > 0)
const selectedCountLabel = computed(() =>
    pluralize(props.table.selection.selectedCountLabel, selected.value.length, {
        count: new Intl.NumberFormat(props.table.selection.locale).format(
            selected.value.length,
        ),
    }),
)
const visitSort = (sort: string | null) =>
    navigation.visit({ [parameter('sort', 'sort')]: sort })
</script>

<template>
    <div class="fi-ta">
        <span
            v-if="reordering"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="fi-sr-only"
            >{{ reorder.state.value.announcement }}</span
        >
        <div
            :class="[
                'fi-ta-ctn',
                {
                    'fi-ta-ctn-with-header': hasHeading || hasHeaderToolbar,
                    'fi-ta-ctn-with-footer': table.pagination !== null,
                    'fi-ta-ctn-with-content-layout': Boolean(
                        table.columnsLayout,
                    ),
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
                            <Action
                                v-if="reordering"
                                :node="reordering.triggerAction"
                                :click-handler="toggleReordering"
                            />
                            <template
                                v-if="selected.length > 0 && !isReordering"
                            >
                                <Action
                                    v-for="action in table.bulkActions"
                                    :key="action.key ?? action.type"
                                    :node="action"
                                />
                            </template>
                            <GroupingSettings
                                v-if="grouping?.isSettingsVisible"
                                :grouping="grouping"
                                @change="
                                    (value) =>
                                        navigation.visit({
                                            [parameter('group', 'group')]:
                                                value,
                                        })
                                "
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

                            <ColumnManager
                                v-if="table.columnManager"
                                :manager="table.columnManager"
                                :host="table.host ?? {}"
                                @applied="navigation.reload(() => {})"
                            />
                        </div>
                    </div>
                </div>

                <div
                    v-if="isReordering && reordering"
                    role="status"
                    aria-live="polite"
                    class="fi-ta-reorder-indicator"
                >
                    <svg
                        v-if="reorder.state.value.isSaving"
                        fill="none"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                        class="fi-icon fi-loading-indicator"
                        aria-hidden="true"
                    >
                        <path
                            clip-rule="evenodd"
                            d="M12 19C15.866 19 19 15.866 19 12C19 8.13401 15.866 5 12 5C8.13401 5 5 8.13401 5 12C5 15.866 8.13401 19 12 19ZM12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
                            fill="currentColor"
                            fill-rule="evenodd"
                            opacity="0.2"
                        />
                        <path
                            d="M2 12C2 6.47715 6.47715 2 12 2V5C8.13401 5 5 8.13401 5 12H2Z"
                            fill="currentColor"
                        />
                    </svg>
                    {{ reordering.indicator }}
                </div>

                <div
                    v-if="selected.length > 0 && !isReordering"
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
                    <template v-if="hasRecords && table.columnsLayout">
                        <ContentHeader
                            :layout="table.columnsLayout"
                            :sort="table.sort"
                            :has-page-checkbox="
                                isSelectionEnabled && hasPageCheckbox
                            "
                            @sort="visitSort"
                        >
                            <input
                                v-if="isSelectionEnabled && hasPageCheckbox"
                                type="checkbox"
                                autocomplete="off"
                                :aria-label="table.selection.pageCheckboxLabel"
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
                        </ContentHeader>
                        <GridRecords
                            :layout="table.columnsLayout"
                            :records="records as LayoutRecordNode[]"
                            :columns="table.columns"
                            :selected="selected"
                            :collapsed-groups="collapsedGroups"
                            :collapse-icon="grouping?.collapseIcon ?? null"
                            :is-groups-only="Boolean(grouping?.isGroupsOnly)"
                            :is-group-collapsible="
                                Boolean(grouping?.isCollapsible)
                            "
                            :is-reordering="isReordering"
                            :has-group-checkbox="
                                (record) => hasGroupCheckbox(record.groupHeader)
                            "
                            :sortable-list="reorder.sortableList.value"
                            @toggle-record="
                                (key) => setSelected(toggleKey(selected, key))
                            "
                            @reorder="reorder.save"
                        >
                            <template #groupCheckbox="{ record }">
                                <GroupCheckbox
                                    :checkbox="record.groupHeader!.checkbox!"
                                    :selected="selected"
                                    @change="setSelected"
                                />
                            </template>
                            <template #reorder="{ record, index, sortable }">
                                <ReorderControls
                                    v-if="reordering"
                                    :reordering="reordering"
                                    :record="record"
                                    :position="index + 1"
                                    :count="records.length"
                                    :sortable="sortable"
                                />
                            </template>
                        </GridRecords>
                    </template>
                    <table
                        v-else-if="hasRecords"
                        :aria-label="table.accessibleLabel"
                        class="fi-ta-table"
                    >
                        <thead>
                            <ColumnGroupsRow
                                v-if="table.columnGroups"
                                :cells="table.columnGroups"
                                :has-selection="
                                    isSelectionEnabled || isReordering
                                "
                                :has-record-actions="hasRecordActions"
                            />
                            <tr>
                                <th v-if="isReordering" />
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
                                    @sort="visitSort"
                                />

                                <template v-if="hasRecordActions">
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
                            <SortableList
                                :ids="reorder.sortableList.value.ids"
                                :is-enabled="
                                    reorder.sortableList.value.isEnabled
                                "
                                :animation-duration="
                                    reorder.sortableList.value
                                        .animationDuration ?? null
                                "
                                :get-label="reorder.sortableList.value.getLabel"
                                :messages="reorder.sortableList.value.messages"
                                @reorder="reorder.save"
                            >
                                <template
                                    v-for="(record, index) in records"
                                    :key="record.key"
                                >
                                    <SummaryRow
                                        v-if="record.groupSummaryBefore"
                                        :row="record.groupSummaryBefore"
                                        :has-selection="
                                            isSelectionEnabled || isReordering
                                        "
                                        :has-record-actions="hasRecordActions"
                                    />
                                    <GroupHeaderRow
                                        v-if="record.groupHeader"
                                        :header="record.groupHeader"
                                        :col-span="rowColumnsCount"
                                        :has-selection="
                                            isSelectionEnabled || isReordering
                                        "
                                        :collapse-icon="
                                            grouping?.collapseIcon ?? null
                                        "
                                        :is-collapsed="
                                            collapsedGroups.isCollapsed(
                                                record.groupTitle,
                                            )
                                        "
                                        :has-checkbox="
                                            hasGroupCheckbox(record.groupHeader)
                                        "
                                        @toggle="
                                            collapsedGroups.toggle(
                                                record.groupTitle,
                                            )
                                        "
                                    >
                                        <template #checkbox>
                                            <GroupCheckbox
                                                v-if="
                                                    hasGroupCheckbox(
                                                        record.groupHeader,
                                                    )
                                                "
                                                :checkbox="
                                                    record.groupHeader.checkbox
                                                "
                                                :selected="selected"
                                                @change="setSelected"
                                            />
                                        </template>
                                    </GroupHeaderRow>
                                    <SortableItem
                                        v-if="!grouping?.isGroupsOnly"
                                        :id="record.key"
                                        v-slot="sortable"
                                        is-draggable-by-item
                                    >
                                        <tr
                                            :ref="sortable.itemRef"
                                            :data-sortable-item="
                                                isReordering
                                                    ? record.key
                                                    : undefined
                                            "
                                            :class="[
                                                record.class,
                                                {
                                                    'fi-sortable-ghost':
                                                        sortable.isDragging,
                                                    'fi-selected':
                                                        selected.includes(
                                                            record.key,
                                                        ),
                                                    'fi-collapsed':
                                                        Boolean(
                                                            grouping?.isCollapsible,
                                                        ) &&
                                                        collapsedGroups.isCollapsed(
                                                            record.groupTitle,
                                                        ),
                                                },
                                            ]"
                                        >
                                            <td
                                                v-if="
                                                    isReordering && reordering
                                                "
                                                class="fi-ta-cell"
                                            >
                                                <ReorderControls
                                                    :reordering="reordering"
                                                    :record="record"
                                                    :position="index + 1"
                                                    :count="records.length"
                                                    :sortable="sortable"
                                                />
                                            </td>
                                            <td
                                                v-if="isSelectionEnabled"
                                                class="fi-ta-cell fi-ta-selection-cell"
                                            >
                                                <input
                                                    v-if="record.isSelectable"
                                                    type="checkbox"
                                                    autocomplete="off"
                                                    :aria-label="
                                                        record.checkboxLabel
                                                    "
                                                    :value="record.key"
                                                    class="fi-ta-record-checkbox fi-checkbox-input"
                                                    :disabled="
                                                        Boolean(
                                                            controller?.isSelectionDisabled,
                                                        )
                                                    "
                                                    :checked="
                                                        selected.includes(
                                                            record.key,
                                                        )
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
                                                v-for="(
                                                    cell, cellIndex
                                                ) in record.cells"
                                                :key="cell.name"
                                                :class="cell.class ?? undefined"
                                                :style="cell.style ?? undefined"
                                            >
                                                <Cell
                                                    :cell="cell"
                                                    :column="
                                                        table.columns[cellIndex]
                                                    "
                                                />
                                            </td>

                                            <td
                                                v-if="hasRecordActions"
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
                                                        :key="
                                                            action.key ??
                                                            action.type
                                                        "
                                                        :node="action"
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    </SortableItem>
                                </template>
                            </SortableList>
                            <SummaryRow
                                v-for="(row, index) in table.summaryRows ?? []"
                                :key="`summary-${index}`"
                                :row="row"
                                :has-selection="
                                    isSelectionEnabled || isReordering
                                "
                                :has-record-actions="hasRecordActions"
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
