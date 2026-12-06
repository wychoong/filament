<script setup lang="ts">
import { onMounted } from 'vue'
import { reportMissingView } from './missing.ts'

const props = defineProps<{ view: string }>()

if (
    (window as { filamentThrowOnMissingComponents?: boolean })
        .filamentThrowOnMissingComponents
) {
    throw new Error(`[${props.view}] is not available in the Vue front end.`)
}

onMounted(() => reportMissingView(props.view))
</script>

<template>
    <div
        class="fi-inertia-missing-component"
        :data-missing-component="view"
        role="note"
    >
        [{{ view }}] is not available in the Vue front end.
    </div>
</template>
