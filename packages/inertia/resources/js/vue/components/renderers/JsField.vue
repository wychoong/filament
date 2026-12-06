<script setup lang="ts">
import { computed } from 'vue'
import {
    containerOf,
    jsFieldConfiguration,
    jsFieldRendererProps,
    rendererUtilities,
} from '../../../core/js-renderer.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError, useFieldState, usePage } from '../../context.ts'
import FieldWrapper from '../fields/FieldWrapper.vue'
import { useLiveUpdates } from '../fields/field.ts'
import AsyncRendererHost from './AsyncRendererHost.vue'

/**
 * `Filament\Forms\Components\JsField`: a field whose input a JS renderer draws (`jsFieldRendererProps()` in the shared
 * core): its `onChange()` writes the field's state to the store, and a live field then refreshes the schema.
 */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()
const p = computed(() => props.node.props)
const [state] = useFieldState<unknown>(() => props.node.statePath)
const error = useFieldError(() => props.node.statePath)
const live = useLiveUpdates(() => props.node)
const fieldConfiguration = computed(() =>
    jsFieldConfiguration(p.value, Boolean(error.value)),
)

const rendererProps = jsFieldRendererProps({
    store: page.store,
    setState: page.setState,
    statePath: props.node.statePath,
    getLatest: () => ({
        fieldConfiguration: fieldConfiguration.value,
        configuration: p.value.rendererConfiguration ?? {},
        live,
    }),
})

const getContext = (host: HTMLElement) => ({
    host,
    props: rendererProps.getContextProps(),
    utilities: rendererUtilities({
        store: page.store,
        setState: page.setState,
        refreshSchema: page.refreshSchema,
        statePath: props.node.statePath,
        containerStatePath: containerOf(props.node.statePath),
    }),
})

const version = computed(() =>
    JSON.stringify([
        state.value ?? null,
        p.value.rendererConfiguration ?? {},
        fieldConfiguration.value,
    ]),
)
</script>

<template>
    <FieldWrapper :node="node">
        <AsyncRendererHost
            :renderer="p.renderer"
            :get-context="getContext"
            :get-props="rendererProps.getProps"
            :version="version"
            :loading-label="p.loadingLabel"
            :error-label="p.errorLabel"
            :error-icon="p.errorIcon"
            error-class="fi-fo-field-wrp-error-message"
            description="JS field"
        />
    </FieldWrapper>
</template>
