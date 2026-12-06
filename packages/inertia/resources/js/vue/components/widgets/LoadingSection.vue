<script setup lang="ts">
import LoadingPlaceholder from './LoadingPlaceholder.vue'

/**
 * Filament's loading section (`<x-filament::loading-section>`), shown where a lazy widget will be.
 */
defineProps<{
    label: string
    columnClass?: string | null
    columnStyle?: string | null
}>()
</script>

<template>
    <div
        role="status"
        aria-busy="true"
        :class="[columnClass, 'fi-section fi-loading-section']"
        :style="['height: 8rem', columnStyle ?? '']"
    >
        <span class="fi-sr-only">{{ label }}</span>
        <div aria-hidden="true" class="fi-loading-placeholder-content">
            <LoadingPlaceholder :label="label" />
        </div>
    </div>
</template>
