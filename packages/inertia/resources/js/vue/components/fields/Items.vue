<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ActionNode } from '../../../core/actions.ts'
import {
    itemReorderLabels,
    type ItemNode,
    type ItemsLayout,
    itemsPrefix,
    orderItems,
    readItemCollapsed,
    storeItemCollapsed,
    syncCollapsedItems,
} from '../../../core/items.ts'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode, Text } from '../../../core/types.ts'
import { SortableItem, SortableList } from '../../sortable.ts'
import Action from '../actions/Action.vue'
import BareSchemaComponent from '../BareSchemaComponent.vue'
import Icon from '../Icon.vue'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'
import BlockPicker from './BlockPicker.vue'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes } from './field.ts'
import ItemEndActions from './ItemEndActions.vue'
import ItemStartActions from './ItemStartActions.vue'
import { useRunItemAction } from './use-item-action.ts'

type TableColumn = {
    label: Text
    isHeaderLabelHidden: boolean
    isMarkedAsRequired: boolean
    canHeaderWrap: boolean
    alignment: string | null
    width: string | null
}

/**
 * The repeater (`repeater.index`, `.simple` and `.table`) and the builder, with the markup of their
 * `toEmbeddedHtml()`: items with their headers (reorder handle, move up / down, label and number, block icon, extra,
 * edit, clone and delete actions, collapse toggle), add-between actions or labels between items, collapse and expand
 * all, and the add action (a block picker for the builder). Each item is its child schema, keyed by the item's key.
 * Dragging an item by its handle, or picking it up from the handle with the keyboard, runs the field's `reorder`
 * action with the new order, shown at once until the server answers.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const runItemAction = useRunItemAction()
const items = computed<ItemNode[]>(() => p.value.items ?? [])
const layout = computed<ItemsLayout>(() => p.value.layout)
const prefix = computed(() => itemsPrefix(layout.value))
const itemKeys = computed(() =>
    items.value.map((item) => item.key).join('\u0000'),
)
const pendingOrder = ref<string[] | null>(null)
const orderedItems = computed(() => orderItems(items.value, pendingOrder.value))
const reorderAction = computed(
    () => (p.value.reorderAction ?? null) as ActionNode | null,
)
const labelsByKey = computed(() =>
    itemReorderLabels(items.value, p.value.reordering?.item),
)
const collapsed = ref<Record<string, boolean>>(
    Object.fromEntries(
        items.value.map((item) => [item.key, readItemCollapsed(item)]),
    ),
)
const schemas = computed(() => props.node.schemas ?? {})
const addAction = computed(
    () => (p.value.addAction ?? null) as ActionNode | null,
)

// New items start expanded (or as the server says); removed ones are forgotten. A new list of items also replaces a
// dropped order waiting for the server.
watch(itemKeys, () => {
    pendingOrder.value = null
    collapsed.value = syncCollapsedItems(items.value, collapsed.value)
})

function onReorder(keys: string[]): void {
    pendingOrder.value = keys

    if (reorderAction.value) {
        runItemAction(reorderAction.value, { items: keys })
    }
}

function setItemCollapsed(item: ItemNode, isCollapsed: boolean): void {
    collapsed.value = { ...collapsed.value, [item.key]: isCollapsed }
    storeItemCollapsed(item, isCollapsed)
}

function setAllCollapsed(isCollapsed: boolean): void {
    for (const item of items.value) {
        setItemCollapsed(item, isCollapsed)
    }
}

const hasStartActions = (item: ItemNode) =>
    Boolean(reorderAction.value || item.moveUpAction || item.moveDownAction)
const hasEndActions = (item: ItemNode) =>
    Boolean(
        item.extraActions.length ||
        item.editAction ||
        item.cloneAction ||
        item.deleteAction,
    )

const hasHeader = (item: ItemNode) =>
    p.value.hasItemHeaders &&
    (hasStartActions(item) ||
        isFilled(item.label) ||
        Boolean(item.icon) ||
        hasEndActions(item) ||
        p.value.isCollapsible)

const columns = computed<TableColumn[]>(() => p.value.tableColumns ?? [])
const hasReorderColumn = computed(
    () =>
        items.value.length > 1 &&
        (p.value.isReorderableWithButtons || Boolean(reorderAction.value)),
)
const hasActionsColumn = computed(() =>
    items.value.some((item) => hasEndActions(item)),
)

const cellComponent = (item: ItemNode, key: string | null) =>
    (schemas.value[item.key]?.components ?? []).find(
        (candidate) => candidate.key === key,
    )
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <div
            :id="p.id"
            role="group"
            :aria-labelledby="`${p.id}-label`"
            :aria-describedby="accessibilityAttributes['aria-describedby']"
            :class="[
                prefix,
                {
                    'fi-collapsible': p.isCollapsible,
                    'fi-compact': layout === 'table' && p.isCompact,
                },
            ]"
        >
            <!-- Table repeater -->
            <table v-if="layout === 'table' && items.length > 0">
                <thead>
                    <tr>
                        <th
                            v-if="hasReorderColumn"
                            scope="col"
                            class="fi-fo-table-repeater-empty-header-cell"
                        >
                            <span class="fi-sr-only">{{
                                p.labels?.reorderColumn
                            }}</span>
                        </th>
                        <th
                            v-for="(column, index) in columns"
                            :key="index"
                            scope="col"
                            :class="[
                                { 'fi-wrapped': column.canHeaderWrap },
                                column.alignment
                                    ? `fi-align-${column.alignment}`
                                    : null,
                            ]"
                            :style="
                                column.width
                                    ? { width: column.width }
                                    : undefined
                            "
                        >
                            <TextContent
                                v-if="column.isHeaderLabelHidden"
                                class="fi-sr-only"
                                :text="column.label"
                            />
                            <template v-else>
                                <TextContent :text="column.label" />
                                <template v-if="column.isMarkedAsRequired">
                                    <sup
                                        aria-hidden="true"
                                        class="fi-fo-table-repeater-header-required-mark"
                                        >*</sup
                                    >
                                    <span class="fi-sr-only">
                                        {{ p.labels?.requiredMark }}</span
                                    >
                                </template>
                            </template>
                        </th>
                        <th
                            v-if="hasActionsColumn"
                            scope="col"
                            class="fi-fo-table-repeater-empty-header-cell"
                        >
                            <span class="fi-sr-only">{{
                                p.labels?.actionsColumn
                            }}</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <SortableList
                        :ids="orderedItems.map((item) => item.key)"
                        :is-enabled="Boolean(reorderAction) && items.length > 1"
                        :get-label="
                            (key: string) => labelsByKey.get(key) ?? key
                        "
                        :messages="p.reordering"
                        @reorder="onReorder"
                    >
                        <SortableItem
                            v-for="item in orderedItems"
                            :id="item.key"
                            :key="item.key"
                            v-slot="sortable"
                        >
                            <tr
                                :ref="sortable.itemRef"
                                :class="
                                    sortable.isDragging
                                        ? 'fi-sortable-ghost'
                                        : undefined
                                "
                            >
                                <td v-if="hasReorderColumn">
                                    <div
                                        v-if="hasStartActions(item)"
                                        class="fi-fo-table-repeater-actions"
                                    >
                                        <ItemStartActions
                                            :item="item"
                                            :sortable="sortable"
                                            :reorder-action="reorderAction"
                                            :is-reorderable-with-buttons="
                                                Boolean(
                                                    p.isReorderableWithButtons,
                                                )
                                            "
                                            tag="div"
                                        />
                                    </div>
                                </td>
                                <template
                                    v-for="(cell, index) in item.cells ?? []"
                                    :key="index"
                                >
                                    <template v-if="cell.isHidden">
                                        <BareSchemaComponent
                                            v-if="cellComponent(item, cell.key)"
                                            :node="
                                                cellComponent(item, cell.key)!
                                            "
                                        />
                                    </template>
                                    <td
                                        v-else-if="
                                            cellComponent(item, cell.key)
                                        "
                                        :class="
                                            cell.verticalAlignment
                                                ? `fi-vertical-align-${cell.verticalAlignment}`
                                                : undefined
                                        "
                                    >
                                        <BareSchemaComponent
                                            :node="
                                                cellComponent(item, cell.key)!
                                            "
                                        />
                                    </td>
                                    <td v-else class="fi-hidden" />
                                </template>
                                <td v-if="hasActionsColumn">
                                    <div
                                        v-if="hasEndActions(item)"
                                        class="fi-fo-table-repeater-actions"
                                    >
                                        <ItemEndActions
                                            :item="item"
                                            tag="div"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </SortableItem>
                    </SortableList>
                </tbody>
            </table>

            <!-- Simple repeater -->
            <ul
                v-else-if="layout === 'simple' && items.length > 0"
                :class="[
                    p.gridAttributes?.class,
                    'fi-fo-simple-repeater-items',
                ]"
                :style="p.gridAttributes?.style ?? undefined"
            >
                <SortableList
                    :ids="orderedItems.map((item) => item.key)"
                    :is-enabled="Boolean(reorderAction) && items.length > 1"
                    :get-label="(key: string) => labelsByKey.get(key) ?? key"
                    :messages="p.reordering"
                    @reorder="onReorder"
                >
                    <SortableItem
                        v-for="item in orderedItems"
                        :id="item.key"
                        :key="item.key"
                        v-slot="sortable"
                    >
                        <li
                            :ref="sortable.itemRef"
                            :class="[
                                'fi-fo-simple-repeater-item',
                                { 'fi-sortable-ghost': sortable.isDragging },
                            ]"
                        >
                            <div class="fi-fo-simple-repeater-item-content">
                                <Schema :schema="schemas[item.key]" />
                            </div>
                            <ul
                                v-if="
                                    hasStartActions(item) || hasEndActions(item)
                                "
                                class="fi-fo-simple-repeater-item-actions"
                            >
                                <ItemStartActions
                                    :item="item"
                                    :sortable="sortable"
                                    :reorder-action="reorderAction"
                                    :is-reorderable-with-buttons="
                                        Boolean(p.isReorderableWithButtons)
                                    "
                                    tag="li"
                                />
                                <ItemEndActions :item="item" tag="li" />
                            </ul>
                        </li>
                    </SortableItem>
                </SortableList>
            </ul>

            <!-- Repeater and builder -->
            <template v-else-if="layout === 'index' || layout === 'builder'">
                <div
                    v-if="p.collapseAllAction || p.expandAllAction"
                    :class="[
                        `${prefix}-actions`,
                        { 'fi-hidden': items.length < 2 },
                    ]"
                >
                    <span v-if="p.collapseAllAction">
                        <Action
                            :node="p.collapseAllAction"
                            :click-handler="() => setAllCollapsed(true)"
                        />
                    </span>
                    <span v-if="p.expandAllAction">
                        <Action
                            :node="p.expandAllAction"
                            :click-handler="() => setAllCollapsed(false)"
                        />
                    </span>
                </div>

                <ul
                    v-if="items.length > 0"
                    :class="[
                        layout === 'builder' ? null : p.gridAttributes?.class,
                        `${prefix}-items`,
                    ]"
                    :style="
                        layout === 'builder'
                            ? undefined
                            : (p.gridAttributes?.style ?? undefined)
                    "
                >
                    <SortableList
                        :ids="orderedItems.map((item) => item.key)"
                        :is-enabled="Boolean(reorderAction) && items.length > 1"
                        :get-label="
                            (key: string) => labelsByKey.get(key) ?? key
                        "
                        :messages="p.reordering"
                        @reorder="onReorder"
                    >
                        <template
                            v-for="(item, index) in orderedItems"
                            :key="item.key"
                        >
                            <SortableItem :id="item.key" v-slot="sortable">
                                <li
                                    :ref="sortable.itemRef"
                                    :class="[
                                        `${prefix}-item`,
                                        {
                                            [`${prefix}-item-has-header`]:
                                                hasHeader(item),
                                            'fi-collapsed': Boolean(
                                                collapsed[item.key],
                                            ),
                                            'fi-sortable-ghost':
                                                sortable.isDragging,
                                        },
                                    ]"
                                >
                                    <div
                                        v-if="hasHeader(item)"
                                        :class="`${prefix}-item-header`"
                                        @click="
                                            p.isCollapsible
                                                ? setItemCollapsed(
                                                      item,
                                                      !collapsed[item.key],
                                                  )
                                                : null
                                        "
                                    >
                                        <ul
                                            v-if="hasStartActions(item)"
                                            :class="`${prefix}-item-header-start-actions`"
                                        >
                                            <ItemStartActions
                                                :item="item"
                                                :sortable="sortable"
                                                :reorder-action="reorderAction"
                                                :is-reorderable-with-buttons="
                                                    Boolean(
                                                        p.isReorderableWithButtons,
                                                    )
                                                "
                                                tag="li"
                                            />
                                        </ul>

                                        <Icon
                                            v-if="item.icon"
                                            :icon="item.icon"
                                            :class="`${prefix}-item-header-icon`"
                                        />

                                        <component
                                            :is="p.headingTag ?? 'h4'"
                                            v-if="isFilled(item.label)"
                                            :class="[
                                                `${prefix}-item-header-label`,
                                                {
                                                    'fi-truncated':
                                                        p.isItemLabelTruncated,
                                                },
                                            ]"
                                        >
                                            <TextContent :text="item.label" />{{
                                                item.number !== null
                                                    ? ` ${item.number}`
                                                    : ''
                                            }}
                                        </component>

                                        <ul
                                            v-if="
                                                hasEndActions(item) ||
                                                p.isCollapsible
                                            "
                                            :class="`${prefix}-item-header-end-actions`"
                                        >
                                            <ItemEndActions
                                                :item="item"
                                                tag="li"
                                            />
                                            <li
                                                v-if="p.isCollapsible"
                                                :class="`${prefix}-item-header-collapsible-actions`"
                                                @click.stop="
                                                    setItemCollapsed(
                                                        item,
                                                        !collapsed[item.key],
                                                    )
                                                "
                                            >
                                                <div
                                                    :class="`${prefix}-item-header-collapse-action`"
                                                >
                                                    <Action
                                                        :node="p.collapseAction"
                                                        :click-handler="
                                                            () => {}
                                                        "
                                                    />
                                                </div>
                                                <div
                                                    :class="`${prefix}-item-header-expand-action`"
                                                >
                                                    <Action
                                                        :node="p.expandAction"
                                                        :click-handler="
                                                            () => {}
                                                        "
                                                    />
                                                </div>
                                            </li>
                                        </ul>
                                    </div>

                                    <div
                                        :class="[
                                            `${prefix}-item-content`,
                                            {
                                                [`${prefix}-item-content-has-preview`]:
                                                    Boolean(item.preview),
                                            },
                                        ]"
                                        :style="
                                            collapsed[item.key]
                                                ? { display: 'none' }
                                                : undefined
                                        "
                                    >
                                        <template v-if="item.preview">
                                            <div
                                                :class="[
                                                    'fi-fo-builder-item-preview',
                                                    {
                                                        'fi-interactive':
                                                            p.hasInteractiveBlockPreviews,
                                                    },
                                                ]"
                                                v-html="item.preview.html"
                                            />
                                            <div
                                                v-if="
                                                    item.editAction &&
                                                    !p.hasInteractiveBlockPreviews
                                                "
                                                class="fi-fo-builder-item-preview-edit-overlay"
                                                role="button"
                                                @click.stop="
                                                    runItemAction(
                                                        item.editAction!,
                                                    )
                                                "
                                            />
                                        </template>
                                        <Schema
                                            v-else
                                            :schema="schemas[item.key]"
                                        />
                                    </div>
                                </li>
                            </SortableItem>

                            <template v-if="index < items.length - 1">
                                <li
                                    v-if="item.addBetweenAction"
                                    :class="`${prefix}-add-between-items-ctn`"
                                >
                                    <div :class="`${prefix}-add-between-items`">
                                        <div
                                            v-if="layout === 'builder'"
                                            class="fi-fo-builder-block-picker-ctn"
                                        >
                                            <BlockPicker
                                                :trigger="item.addBetweenAction"
                                                :picker="p.blockPicker"
                                                :after-item="item.key"
                                            />
                                        </div>
                                        <Action
                                            v-else
                                            :node="item.addBetweenAction"
                                        />
                                    </div>
                                </li>
                                <li
                                    v-else-if="isFilled(p.labelBetweenItems)"
                                    :class="`${prefix}-label-between-items-ctn`"
                                >
                                    <div
                                        :class="`${prefix}-label-between-items-divider-before`"
                                    />
                                    <span
                                        :class="`${prefix}-label-between-items`"
                                        >{{ p.labelBetweenItems }}</span
                                    >
                                    <div
                                        :class="`${prefix}-label-between-items-divider-after`"
                                    />
                                </li>
                            </template>
                        </template>
                    </SortableList>
                </ul>
            </template>

            <template v-if="addAction">
                <BlockPicker
                    v-if="layout === 'builder'"
                    :trigger="addAction"
                    :picker="p.blockPicker"
                    :alignment="p.addActionAlignment"
                />
                <div
                    v-else
                    :class="[
                        `${prefix}-add`,
                        p.addActionAlignment
                            ? `fi-align-${p.addActionAlignment}`
                            : null,
                    ]"
                >
                    <Action :node="addAction" />
                </div>
            </template>
        </div>
    </FieldWrapper>
</template>
