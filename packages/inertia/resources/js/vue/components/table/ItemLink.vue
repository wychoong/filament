<script setup lang="ts">
import type { Text } from '../../../core/types.ts'
import VisitLink from '../VisitLink.vue'

/**
 * A link inside a cell. A URL of the same panel is visited through Inertia, as cell links are. Its content is
 * `text` when given, otherwise the slot.
 */
defineProps<{ url: string; shouldOpenUrlInNewTab: boolean; text?: Text }>()
</script>

<template>
    <template v-if="shouldOpenUrlInNewTab">
        <a
            v-if="text && typeof text === 'object'"
            :href="url"
            target="_blank"
            rel="noopener noreferrer"
            v-html="text.html"
        />
        <a v-else-if="text !== undefined" :href="url" target="_blank" rel="noopener noreferrer">{{ text ?? '' }}</a>
        <a v-else :href="url" target="_blank" rel="noopener noreferrer"><slot /></a>
    </template>
    <VisitLink v-else-if="text !== undefined" :href="url" :text="text" />
    <VisitLink v-else :href="url"><slot /></VisitLink>
</template>
