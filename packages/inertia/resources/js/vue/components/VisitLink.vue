<script setup lang="ts">
import { router, shouldIntercept } from '@inertiajs/core'
import type { Text } from '../../core/types.ts'

/**
 * A link visited through Inertia, rendered as a bare `<a href>` like Inertia's own link component, so the markup is
 * the Blade view's. With `text`, the link's content is that serialised text (HTML when marked as such); otherwise
 * its slot.
 */
const props = defineProps<{ href: string; text?: Text }>()

const onClick = (event: MouseEvent) => {
    if (shouldIntercept(event)) {
        event.preventDefault()
        router.visit(props.href)
    }
}
</script>

<template>
    <a
        v-if="text && typeof text === 'object'"
        :href="href"
        @click="onClick"
        v-html="text.html"
    />
    <a v-else-if="text !== undefined" :href="href" @click="onClick">{{
        text ?? ''
    }}</a>
    <a v-else :href="href" @click="onClick"><slot /></a>
</template>
