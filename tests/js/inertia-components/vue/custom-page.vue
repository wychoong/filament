<script setup lang="ts">
import { Page } from '@filament/vue'

/** A page component (view `fixtures.custom-page`) inside Filament's page layout, with its header actions. */
defineOptions({ inheritAttrs: false })

defineProps<{ page: { viewData?: { greeting?: string } } }>()
</script>

<template>
    <Page v-bind="$attrs" :page="page">
        <div class="fixture-custom-page">
            {{ page.viewData?.greeting ?? 'No greeting' }}
        </div>
    </Page>
</template>
