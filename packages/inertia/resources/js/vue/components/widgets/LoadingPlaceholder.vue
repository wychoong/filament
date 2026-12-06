<script setup lang="ts">
/**
 * Filament's loading placeholder: a spinner and a label.
 */
defineProps<{ label: string }>()
</script>

<template>
    <span aria-hidden="true" class="fi-loading-placeholder">
        <svg
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            class="fi-icon fi-loading-indicator fi-size-sm fi-loading-indicator-default"
        />
        <span>{{ label }}</span>
    </span>
</template>
