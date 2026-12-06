<script setup lang="ts">
import { computed } from 'vue'
import { rendererUtilities, snapshot } from '../../../core/js-renderer.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { usePage } from '../../context.ts'
import AsyncRendererHost from './AsyncRendererHost.vue'

/** `Filament\Schemas\Components\JsComponent`: a schema component whose content a JS renderer draws. */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()
const p = computed(() => props.node.props)
const configuration = computed(() => p.value.rendererConfiguration ?? {})

const getProps = () => ({
    id: p.value.id,
    configuration: snapshot(configuration.value),
})

const getContext = (host: HTMLElement) => ({
    host,
    props: getProps(),
    utilities: rendererUtilities({
        store: page.store,
        setState: page.setState,
        refreshSchema: page.refreshSchema,
        statePath: props.node.statePath,
        containerStatePath: props.node.statePath ?? '',
    }),
})
</script>

<template>
    <AsyncRendererHost
        :renderer="p.renderer"
        :get-context="getContext"
        :get-props="getProps"
        :version="JSON.stringify(configuration)"
        :content-class="p.extraAttributes?.class ?? undefined"
        :loading-label="p.loadingLabel"
        :error-label="p.errorLabel"
        :error-icon="p.errorIcon"
        description="JS schema component"
    />
</template>
