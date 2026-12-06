<script setup lang="ts">
import { usePage as useInertiaPage } from '@inertiajs/vue3'
import Table from './Table.vue'
import type { TableNode } from './types.ts'

/**
 * Renders the page's table, from the page's `table` prop, as `EmbeddedTable` renders it in Blade.
 */
const inertiaPage = useInertiaPage<{ table?: TableNode | null }>()
</script>

<template>
    <Table v-if="inertiaPage.props.table" :table="inertiaPage.props.table" />
</template>
