<script setup lang="ts">
import {
    type ColumnsLayoutNode,
    contentHeaderSort,
} from '../../../core/table-layout.ts'

/**
 * The header above the records of a table with a columns layout (`generateContentHeaderHtml()`): the page checkbox
 * (the default slot) and the sorting settings, a column select and a direction select that emit the `sort` value.
 */
defineProps<{
    layout: ColumnsLayoutNode
    sort: { column: string | null; direction: string | null }
    hasPageCheckbox: boolean
}>()

const emit = defineEmits<{ sort: [sort: string | null] }>()

const value = (event: Event) => (event.target as HTMLSelectElement).value
</script>

<template>
    <div v-if="layout.sorting || hasPageCheckbox" class="fi-ta-content-header">
        <slot />

        <div v-if="layout.sorting" class="fi-ta-sorting-settings">
            <label>
                <div class="fi-input-wrp">
                    <div
                        class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label"
                    >
                        <span class="fi-input-wrp-label">{{
                            layout.sorting.columnLabel
                        }}</span>
                    </div>
                    <div class="fi-input-wrp-content-ctn">
                        <select
                            class="fi-select-input"
                            :value="sort.column ?? ''"
                            @change="
                                emit(
                                    'sort',
                                    contentHeaderSort(
                                        value($event),
                                        sort.direction,
                                    ),
                                )
                            "
                        >
                            <option value="">
                                {{ layout.sorting.defaultLabel }}
                            </option>
                            <option
                                v-for="option in layout.sorting.options"
                                :key="option.value"
                                :value="option.value"
                            >
                                {{ option.label }}
                            </option>
                        </select>
                    </div>
                </div>
            </label>

            <label v-if="sort.column">
                <span class="fi-sr-only">{{
                    layout.sorting.directionLabel
                }}</span>
                <div class="fi-input-wrp">
                    <div class="fi-input-wrp-content-ctn">
                        <select
                            class="fi-select-input"
                            :value="sort.direction ?? 'asc'"
                            @change="
                                emit('sort', `${sort.column}:${value($event)}`)
                            "
                        >
                            <option value="asc">
                                {{ layout.sorting.ascLabel }}
                            </option>
                            <option value="desc">
                                {{ layout.sorting.descLabel }}
                            </option>
                        </select>
                    </div>
                </div>
            </label>
        </div>
    </div>
</template>
