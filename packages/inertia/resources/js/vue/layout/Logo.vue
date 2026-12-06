<script setup lang="ts">
import TextContent from '../components/TextContent.vue'
import VisitLink from '../components/VisitLink.vue'
import type { LayoutNode } from './types.ts'

defineProps<{ layout: LayoutNode }>()
</script>

<template>
    <VisitLink :href="layout.homeUrl">
        <TextContent tag="div" class="fi-logo" :text="layout.brandName" />
    </VisitLink>
</template>
