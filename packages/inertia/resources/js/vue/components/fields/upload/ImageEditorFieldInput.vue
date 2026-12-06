<script setup lang="ts">
import { ref, watch } from 'vue'

/** A control panel field of the image editor, applied on Enter or blur, as Blade's inputs are. */
const props = defineProps<{ value: number | undefined }>()

const emit = defineEmits<{ commit: [value: number] }>()

const format = (value: number | undefined) =>
    value === undefined ? '' : String(Math.round(value))
const draft = ref(format(props.value))

watch(
    () => props.value,
    (value) => {
        draft.value = format(value)
    },
)

const commit = () => {
    const number = Number.parseFloat(draft.value)

    if (!Number.isNaN(number)) {
        emit('commit', number)
    }
}
</script>

<template>
    <input
        v-model="draft"
        type="text"
        class="fi-input"
        @blur="commit"
        @keydown.enter.prevent.stop="commit"
    />
</template>
