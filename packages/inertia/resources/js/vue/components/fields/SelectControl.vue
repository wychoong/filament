<script setup lang="ts">
import {
    Select as SelectRoot,
    SelectContent,
    SelectEmpty,
    SelectGroup,
    SelectGroupLabel,
    SelectInput,
    SelectItem,
    SelectList,
    SelectTrigger,
} from '@ui-sdk/vue/select'
import { computed, onBeforeUnmount, shallowRef, watchEffect } from 'vue'
import {
    createSelectSearch,
    groupOptions,
    type SelectMethodCaller,
    type SelectMethods,
    selectMessage,
    selectValues,
    visibleSelectOptions,
} from '../../../core/select.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import { SortableItem, SortableList, withoutRole } from '../../sortable.ts'
import TextContent from '../TextContent.vue'

/**
 * Filament's JavaScript select (`fi-select-input`) as a control, shared by the select field and searchable select
 * columns: the state comes in and changes go out through `commit`, and the server's search results and labels are
 * asked for with `callMethod` (`createSelectSearch()` in the shared core). UI SDK's `Select` gives the keyboard,
 * typeahead and the top-layer listbox; the markup is Filament's.
 *
 * A multiple select's badges reorder by dragging (or with the keyboard, from a focused badge) when `reorderable()`.
 */
const props = defineProps<{
    props: Record<string, any>
    state: unknown
    accessibilityAttributes: Record<string, string | undefined>
    callMethod: SelectMethodCaller | null
    methods: SelectMethods
}>()

const emit = defineEmits<{ commit: [next: unknown] }>()

const version = shallowRef(0)
const search = createSelectSearch({
    getProps: () => props.props,
    getCallMethod: () => props.callMethod,
    methods: props.methods,
    onChange: () => {
        version.value++
    },
})

onBeforeUnmount(() => search.dispose())

const searchState = computed(() => {
    void version.value

    return search.getState()
})
const p = computed(() => props.props)
const isMultiple = computed(() => Boolean(p.value.isMultiple))
const isDisabled = computed(() => Boolean(p.value.isDisabled))
const selection = computed(() => selectValues(props.state, isMultiple.value))

// Labels of values that are not known yet (a value set by a hook) are asked for once.
watchEffect(() =>
    search.loadMissingLabels(selection.value.values, selection.value.value),
)

const labelOf = (candidate: string) => {
    void version.value

    return search.labelOf(candidate)
}

const groups = computed(() => [
    ...groupOptions(visibleSelectOptions(p.value, searchState.value)).entries(),
])
const hasGroups = computed(() => groups.value.some(([group]) => group !== null))
const maxItems = computed<number | null>(() => p.value.maxItems ?? null)
const hasReachedMaxItems = computed(
    () =>
        isMultiple.value &&
        maxItems.value !== null &&
        selection.value.values.length >= maxItems.value,
)
const message = computed(() =>
    plainText(selectMessage(p.value, searchState.value)),
)
const placeholder = computed(() =>
    isFilled(p.value.placeholder) ? plainText(p.value.placeholder) : '',
)
const canClear = computed(
    () =>
        !isMultiple.value &&
        Boolean(p.value.canSelectPlaceholder) &&
        selection.value.value !== null,
)
const summary = computed(() =>
    (isMultiple.value
        ? selection.value.values
        : selection.value.value
          ? [selection.value.value]
          : []
    )
        .map((candidate) => plainText(labelOf(candidate)))
        .join(', '),
)

const onValueChange = (next: unknown) => {
    if (isMultiple.value) {
        const nextValues = (next as string[]) ?? []

        if (maxItems.value !== null && nextValues.length > maxItems.value) {
            return
        }

        emit('commit', nextValues)

        return
    }

    emit('commit', (next as string | null) ?? null)
}

const removeValue = (candidate: string) =>
    emit(
        'commit',
        selection.value.values.filter((existing) => existing !== candidate),
    )

const isReorderingBadges = computed(
    () =>
        isMultiple.value &&
        Boolean(p.value.isReorderable) &&
        !isDisabled.value &&
        selection.value.values.length > 1,
)

const isOptionDisabled = (option: { value: string; isDisabled: boolean }) =>
    option.isDisabled ||
    (hasReachedMaxItems.value && !selection.value.values.includes(option.value))
</script>

<template>
    <div class="fi-select-input">
        <SelectRoot
            :multiple="isMultiple"
            :value="isMultiple ? selection.values : selection.value"
            :query="searchState.query"
            :filter="p.hasDynamicSearchResults ? false : 'contains'"
            :status="
                searchState.isSearching
                    ? 'loading'
                    : searchState.hasSearchError
                      ? 'error'
                      : 'idle'
            "
            :disabled="isDisabled"
            :required="p.isRequired && !isDisabled"
            :item-to-label="
                (candidate: string) => plainText(labelOf(candidate))
            "
            @value-change="onValueChange"
            @query-change="(next: string) => search.search(next)"
        >
            <div
                :class="[
                    'fi-select-input-ctn',
                    {
                        'fi-select-input-ctn-option-labels-not-wrapped':
                            !p.canOptionLabelsWrap,
                        'fi-select-input-ctn-multiple': isMultiple,
                        'fi-select-input-ctn-reorderable':
                            isMultiple && p.isReorderable,
                        'fi-select-input-ctn-clearable': canClear,
                        'fi-disabled': isDisabled,
                    },
                ]"
            >
                <SelectTrigger
                    v-bind="accessibilityAttributes"
                    :id="p.id"
                    class="fi-select-input-btn"
                    :autofocus="p.isAutofocused"
                >
                    <span v-if="isMultiple" class="fi-sr-only">{{
                        summary
                    }}</span>
                    <div v-else class="fi-select-input-value-ctn">
                        <TextContent
                            v-if="selection.value !== null"
                            class="fi-select-input-value-label"
                            :text="labelOf(selection.value)"
                        />
                        <span v-else class="fi-select-input-placeholder">{{
                            placeholder
                        }}</span>
                    </div>
                </SelectTrigger>

                <div v-if="isMultiple" class="fi-select-input-value-ctn">
                    <div
                        v-if="selection.values.length > 0"
                        class="fi-select-input-value-badges-ctn"
                        @click.stop
                        @mousedown.stop
                    >
                        <SortableList
                            :ids="selection.values"
                            :is-enabled="isReorderingBadges"
                            :get-label="
                                (candidate: string) =>
                                    plainText(labelOf(candidate))
                            "
                            @reorder="(keys: string[]) => emit('commit', keys)"
                        >
                            <SortableItem
                                v-for="candidate in selection.values"
                                :id="candidate"
                                :key="candidate"
                                v-slot="sortable"
                            >
                                <span
                                    :ref="
                                        (element) => {
                                            sortable.itemRef(element)
                                            sortable.handleRef(element)
                                        }
                                    "
                                    v-bind="
                                        withoutRole(sortable.handleAttributes)
                                    "
                                    :data-value="candidate"
                                    :class="[
                                        'fi-badge fi-size-md fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-200',
                                        {
                                            'fi-sortable-ghost':
                                                sortable.isDragging,
                                        },
                                    ]"
                                >
                                    <span class="fi-badge-label-ctn">
                                        <TextContent
                                            :class="[
                                                'fi-badge-label',
                                                {
                                                    'fi-wrapped':
                                                        p.canOptionLabelsWrap,
                                                },
                                            ]"
                                            :text="labelOf(candidate)"
                                        />
                                    </span>
                                    <button
                                        type="button"
                                        :class="[
                                            'fi-badge-delete-btn',
                                            { 'fi-disabled': isDisabled },
                                        ]"
                                        :disabled="isDisabled"
                                        :aria-label="
                                            String(
                                                p.removeButtonLabel ?? '',
                                            ).replace(
                                                ':label',
                                                plainText(labelOf(candidate)),
                                            )
                                        "
                                        @click.stop="removeValue(candidate)"
                                    >
                                        <span
                                            aria-hidden="true"
                                            class="fi-badge-delete-btn-icon"
                                        />
                                    </button>
                                </span>
                            </SortableItem>
                        </SortableList>
                    </div>
                    <span v-else class="fi-select-input-placeholder">{{
                        placeholder
                    }}</span>
                </div>

                <button
                    v-if="canClear"
                    type="button"
                    :class="[
                        'fi-select-input-value-remove-btn',
                        { 'fi-disabled': isDisabled },
                    ]"
                    :aria-label="p.clearButtonLabel"
                    :disabled="isDisabled"
                    @click.stop="emit('commit', null)"
                />

                <SelectContent
                    :side="p.position === 'top' ? 'top' : 'bottom'"
                    align="start"
                    :side-offset="8"
                    class="fi-dropdown-panel fi-scrollable"
                >
                    <div
                        v-if="p.isSearchable"
                        class="fi-select-input-search-ctn"
                    >
                        <SelectInput
                            class="fi-input"
                            :aria-label="p.searchLabel"
                            :placeholder="plainText(p.searchPrompt)"
                        />
                    </div>

                    <div
                        v-if="hasReachedMaxItems"
                        class="fi-select-input-max-items-message"
                    >
                        {{ p.maxItemsMessage }}
                    </div>

                    <div
                        v-if="
                            searchState.isSearching ||
                            searchState.hasSearchError
                        "
                        class="fi-select-input-message"
                        role="status"
                    >
                        {{ message }}
                    </div>
                    <SelectEmpty v-else class="fi-select-input-message">{{
                        message
                    }}</SelectEmpty>

                    <SelectList>
                        <template #render="{ props: listProps }">
                            <ul
                                v-bind="listProps"
                                :class="
                                    hasGroups
                                        ? 'fi-select-input-options-ctn'
                                        : 'fi-dropdown-list'
                                "
                            >
                                <template
                                    v-for="[group, options] in groups"
                                    :key="group ?? ''"
                                >
                                    <template
                                        v-if="group === null && !hasGroups"
                                    >
                                        <SelectItem
                                            v-for="option in options"
                                            :key="option.value"
                                            :value="option.value"
                                            :label="plainText(option.label)"
                                            :disabled="isOptionDisabled(option)"
                                        >
                                            <template
                                                #render="{
                                                    props: itemProps,
                                                    state: itemState,
                                                }"
                                            >
                                                <li
                                                    v-bind="itemProps"
                                                    :class="[
                                                        'fi-dropdown-list-item',
                                                        'fi-select-input-option',
                                                        {
                                                            'fi-selected':
                                                                itemState.highlighted,
                                                            'fi-disabled':
                                                                itemState.disabled,
                                                        },
                                                    ]"
                                                >
                                                    <TextContent
                                                        :text="option.label"
                                                    />
                                                </li>
                                            </template>
                                        </SelectItem>
                                    </template>
                                    <li
                                        v-else-if="group === null"
                                        role="presentation"
                                    >
                                        <ul
                                            class="fi-dropdown-list"
                                            role="presentation"
                                        >
                                            <SelectItem
                                                v-for="option in options"
                                                :key="option.value"
                                                :value="option.value"
                                                :label="plainText(option.label)"
                                                :disabled="
                                                    isOptionDisabled(option)
                                                "
                                            >
                                                <template
                                                    #render="{
                                                        props: itemProps,
                                                        state: itemState,
                                                    }"
                                                >
                                                    <li
                                                        v-bind="itemProps"
                                                        :class="[
                                                            'fi-dropdown-list-item',
                                                            'fi-select-input-option',
                                                            {
                                                                'fi-selected':
                                                                    itemState.highlighted,
                                                                'fi-disabled':
                                                                    itemState.disabled,
                                                            },
                                                        ]"
                                                    >
                                                        <TextContent
                                                            :text="option.label"
                                                        />
                                                    </li>
                                                </template>
                                            </SelectItem>
                                        </ul>
                                    </li>
                                    <SelectGroup v-else>
                                        <template
                                            #render="{ props: groupProps }"
                                        >
                                            <li
                                                v-bind="groupProps"
                                                class="fi-select-input-option-group"
                                            >
                                                <SelectGroupLabel
                                                    class="fi-dropdown-header"
                                                    >{{
                                                        group
                                                    }}</SelectGroupLabel
                                                >
                                                <ul class="fi-dropdown-list">
                                                    <SelectItem
                                                        v-for="option in options"
                                                        :key="option.value"
                                                        :value="option.value"
                                                        :label="
                                                            plainText(
                                                                option.label,
                                                            )
                                                        "
                                                        :disabled="
                                                            isOptionDisabled(
                                                                option,
                                                            )
                                                        "
                                                    >
                                                        <template
                                                            #render="{
                                                                props: itemProps,
                                                                state: itemState,
                                                            }"
                                                        >
                                                            <li
                                                                v-bind="
                                                                    itemProps
                                                                "
                                                                :class="[
                                                                    'fi-dropdown-list-item',
                                                                    'fi-select-input-option',
                                                                    {
                                                                        'fi-selected':
                                                                            itemState.highlighted,
                                                                        'fi-disabled':
                                                                            itemState.disabled,
                                                                    },
                                                                ]"
                                                            >
                                                                <TextContent
                                                                    :text="
                                                                        option.label
                                                                    "
                                                                />
                                                            </li>
                                                        </template>
                                                    </SelectItem>
                                                </ul>
                                            </li>
                                        </template>
                                    </SelectGroup>
                                </template>
                            </ul>
                        </template>
                    </SelectList>
                </SelectContent>
            </div>
        </SelectRoot>
    </div>
</template>
