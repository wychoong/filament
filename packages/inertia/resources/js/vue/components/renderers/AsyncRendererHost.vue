<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import {
    mountJsRenderer,
    type RendererDefinition,
    type RendererLifecycle,
} from '../../../core/js-renderer.ts'
import Icon from '../Icon.vue'

/**
 * Mounts a JS renderer into a host element through the shared `createJsRenderer()` contract (`mountJsRenderer()` in the
 * shared core), inside the `fi-async-component` markup of `HasLoadingPlaceholder`. The renderer is mounted again only
 * when its definition changes; later props reach it through `update()` when `version` changes.
 */
const props = defineProps<{
    renderer: RendererDefinition
    getContext: (host: HTMLElement) => Record<string, unknown>
    getProps: () => unknown
    version: string
    contentClass?: string | null
    loadingLabel: string
    errorLabel: string
    errorIcon?: string | null
    errorClass?: string
    description: string
}>()

const host = ref<HTMLDivElement | null>(null)
const isLoading = ref(true)
const hasError = ref(false)
let lifecycle: RendererLifecycle | null = null

watch(
    [host, () => JSON.stringify(props.renderer)],
    ([element], _previous, onCleanup) => {
        if (!element) {
            return
        }

        isLoading.value = true
        hasError.value = false

        const instance = mountJsRenderer({
            element,
            renderer: props.renderer,
            getContext: props.getContext,
            getProps: props.getProps,
            description: props.description,
            onReady: () => {
                isLoading.value = false
            },
            onFailure: () => {
                hasError.value = true
                isLoading.value = false
            },
        })

        if (!instance) {
            return
        }

        lifecycle = instance

        onCleanup(() => {
            lifecycle = null
            instance.destroy()
        })
    },
    { flush: 'post' },
)

watch(
    () => props.version,
    () => lifecycle?.update(),
)

onBeforeUnmount(() => {
    lifecycle?.destroy()
    lifecycle = null
})
</script>

<template>
    <div class="fi-async-component" :data-loading="String(isLoading)">
        <div
            v-if="isLoading"
            role="status"
            aria-live="polite"
            aria-busy="true"
            class="fi-async-component-loading"
        >
            <span class="fi-sr-only">{{ loadingLabel }}</span>
            <div aria-hidden="true" class="fi-loading-placeholder-content" />
        </div>

        <div
            :class="['fi-async-component-content', contentClass]"
            :inert="isLoading || undefined"
            :aria-hidden="isLoading || undefined"
        >
            <div ref="host" />

            <p
                v-if="hasError"
                role="alert"
                :class="[errorClass, 'fi-async-component-error']"
            >
                <Icon :icon="errorIcon" size="sm" />
                <span>{{ errorLabel }}</span>
            </p>
        </div>
    </div>
</template>
