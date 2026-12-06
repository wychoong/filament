<script setup lang="ts">
import type { EditableCellState } from '../../../core/editable-cell.ts'

/** An editable cell's error (described by the input) and its status for assistive technology. */
defineProps<{ state: EditableCellState; errorId: string }>()
</script>

<template>
    <p v-if="state.error !== undefined" :id="errorId" class="fi-sr-only">
        {{ state.error }}
    </p>
    <p role="status" aria-live="polite" aria-atomic="true" class="fi-sr-only">
        {{ state.status ?? '' }}
    </p>
</template>
