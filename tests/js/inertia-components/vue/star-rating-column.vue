<script setup lang="ts">
import { useRecordState } from '@filament/vue'
import { computed } from 'vue'

/** A table column showing a record's rating as stars (view `fixtures.star-rating-column`). */
const state = useRecordState<number | null>()
const rating = computed(() => state.value ?? 0)
</script>

<template>
    <div class="fi-ta-text fixture-rating-column" :data-rating="rating">
        <span style="color: var(--warning-500)">{{ '★'.repeat(rating) }}</span>
        <span style="color: var(--gray-300)">{{
            '★'.repeat(Math.max(0, 5 - rating))
        }}</span>
    </div>
</template>
