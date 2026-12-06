<script setup lang="ts">
import FilamentPage from './FilamentPage.vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
    <FilamentPage v-bind="$attrs" is-simple />
</template>
