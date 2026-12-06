<script setup lang="ts">
import { computed } from 'vue'
import {
    type ColumnStateItem,
    columnManagerCheckbox,
} from '../../../core/table-structure.ts'

/** A column's or a group's label in the column manager, with its checkbox when columns can be toggled. */
const props = defineProps<{
    state: ColumnStateItem[]
    item: ColumnStateItem
    group: string | null
    hasCheckbox: boolean
}>()

const emit = defineEmits<{ change: [state: ColumnStateItem[]] }>()

const checkbox = computed(() =>
    columnManagerCheckbox(props.state, props.item, props.group),
)
</script>

<template>
    <label class="fi-ta-col-manager-label">
        <input
            v-if="hasCheckbox"
            type="checkbox"
            class="fi-checkbox-input fi-valid"
            :checked="checkbox.isChecked"
            :disabled="checkbox.isDisabled"
            :indeterminate="checkbox.isIndeterminate"
            @change="emit('change', checkbox.toggle())"
        />
        {{ ' ' }}<span v-html="item.label" />
    </label>
</template>
