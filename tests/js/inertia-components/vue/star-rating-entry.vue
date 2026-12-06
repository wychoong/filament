<script setup lang="ts">
import { EntryWrapper, useRecordState } from '@filament/vue'
import { computed } from 'vue'

/** An infolist entry showing a rating inside Filament's entry wrapper (view `fixtures.star-rating-entry`). */
const state = useRecordState<number | null>()
const rating = computed(() => state.value ?? 0)
</script>

<template>
    <EntryWrapper>
        <span class="fixture-rating-entry"
            >{{ '★'.repeat(rating) }} ({{ rating }} / 5)</span
        >
    </EntryWrapper>
</template>
