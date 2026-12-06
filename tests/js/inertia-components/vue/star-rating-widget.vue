<script setup lang="ts">
import { Section, useNodeProps } from '@filament/vue'

/** A dashboard widget in Filament's section card (view `fixtures.star-rating-widget`). */
const props = useNodeProps<{ viewData: { average: number } }>()
</script>

<template>
    <Section heading="Average rating" description="Across all rated posts">
        <p class="fixture-rating-widget">{{ props.viewData.average }} / 5</p>
    </Section>
</template>
