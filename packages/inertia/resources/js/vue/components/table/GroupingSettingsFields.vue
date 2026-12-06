<script setup lang="ts">
import type { GroupingNode } from '../../../core/table-structure.ts'

/** The group and direction selects of the grouping settings, inline (with a prefix label) or in the dropdown. */
defineProps<{ grouping: GroupingNode; isInline: boolean }>()

const emit = defineEmits<{ change: [group: string, direction: string] }>()

const value = (event: Event) => (event.target as HTMLSelectElement).value
</script>

<template>
    <div class="fi-ta-grouping-settings-fields">
        <label>
            <span v-if="!isInline">{{ grouping.labels.group }}</span>
            <div class="fi-input-wrp">
                <div
                    v-if="isInline"
                    class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label"
                >
                    <span class="fi-input-wrp-label">{{
                        grouping.labels.group
                    }}</span>
                </div>
                <div class="fi-input-wrp-content-ctn">
                    <select
                        class="fi-select-input"
                        :value="grouping.group ?? ''"
                        @change="
                            emit('change', value($event), grouping.direction)
                        "
                    >
                        <option value="">-</option>
                        <option
                            v-for="option in grouping.options"
                            :key="option.value"
                            :value="option.value"
                        >
                            {{ option.label }}
                        </option>
                    </select>
                </div>
            </div>
        </label>

        <label v-if="!grouping.isDirectionHidden && grouping.group">
            <span :class="isInline ? 'fi-sr-only' : undefined">{{
                grouping.labels.direction
            }}</span>
            <div class="fi-input-wrp">
                <div class="fi-input-wrp-content-ctn">
                    <select
                        class="fi-select-input"
                        :value="grouping.direction"
                        @change="
                            emit('change', grouping.group ?? '', value($event))
                        "
                    >
                        <option value="asc">{{ grouping.labels.asc }}</option>
                        <option value="desc">{{ grouping.labels.desc }}</option>
                    </select>
                </div>
            </div>
        </label>
    </div>
</template>
