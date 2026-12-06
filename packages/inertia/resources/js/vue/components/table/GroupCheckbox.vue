<script setup lang="ts">
import { computed } from 'vue'
import {
    type GroupCheckboxNode,
    groupCheckboxState,
} from '../../../core/table-structure.ts'

/**
 * The checkbox of a group's header (`generateGroupCheckboxHtml()`): checked when every selectable record of the group
 * is selected (on any page), indeterminate when some are, and selecting or deselecting all of them when clicked.
 */
const props = defineProps<{
    checkbox: GroupCheckboxNode
    selected: string[]
}>()

const emit = defineEmits<{ change: [selected: string[]] }>()

const state = computed(() => groupCheckboxState(props.checkbox, props.selected))
</script>

<template>
    <input
        type="checkbox"
        autocomplete="off"
        :aria-label="checkbox.label"
        class="fi-ta-group-checkbox fi-checkbox-input"
        :disabled="state.isDisabled"
        :checked="state.isChecked"
        :indeterminate="state.isIndeterminate"
        @change="emit('change', state.toggle())"
    />
</template>
