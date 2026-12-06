<script setup lang="ts">
import { computed } from 'vue'
import { usePage } from '../context.ts'

/**
 * An icon resolved on the server (see `Filament\Support\Frontend\IconRegistry`), with the same `fi-icon` and size
 * classes as `generate_icon_html()`. Other attributes, such as `class`, `style` and listeners, go to the icon's
 * element, so it can be a tooltip's trigger.
 */
const props = withDefaults(
    defineProps<{ icon: string | null | undefined; size?: string | null }>(),
    { size: 'md' },
)

const page = usePage()

const definition = computed(() =>
    props.icon ? (page.icons[props.icon] ?? null) : null,
)

const svgAttributes = computed(() => {
    if (definition.value?.type !== 'svg') {
        return {}
    }

    const { class: _class, ...attributes } = definition.value
        .attributes as Record<string, string>

    return attributes
})

const classes = computed(() => ['fi-icon', props.size ? `fi-size-${props.size}` : null])
</script>

<template>
    <img
        v-if="definition?.type === 'img'"
        :class="classes"
        :src="definition.src"
        alt=""
    />
    <span
        v-else-if="definition?.type === 'html'"
        :class="classes"
        v-html="definition.content"
    />
    <svg
        v-else-if="definition?.type === 'svg'"
        v-bind="svgAttributes"
        :class="classes"
        v-html="definition.content"
    />
</template>
