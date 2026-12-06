<script setup lang="ts">
import { type Component, shallowRef, watchEffect } from 'vue'
import type { ComponentNode } from '../../../../core/types.ts'
import FieldWrapper from '../FieldWrapper.vue'
import DefaultFileUpload from './DefaultFileUpload.vue'

/**
 * The file upload field: the default interface (built on UI SDK's file input), or FilePond with `filepond()` on
 * `Filament\Inertia\Forms\Components\FileUpload` (its own chunk, the field's wrapper shown while it loads; loaded here
 * rather than with `defineAsyncComponent()`, whose loading component gets no props). Both upload each file when it is
 * chosen to the page's upload endpoint, and the field's state holds only the references it answers with; saving the
 * form stores the files.
 */
const props = defineProps<{ node: ComponentNode }>()

let loading: Promise<Component> | null = null
const filePond = shallowRef<Component | null>(null)

watchEffect(() => {
    if (props.node.props.isFilePond && !filePond.value) {
        loading ??= import('./FilePondUpload.vue').then(
            (module) => module.default,
        )
        void loading.then((component) => {
            filePond.value = component
        })
    }
})
</script>

<template>
    <template v-if="node.props.isFilePond">
        <component :is="filePond" v-if="filePond" :node="node" />
        <FieldWrapper v-else :node="node" label-tag="div" />
    </template>
    <DefaultFileUpload v-else :node="node" />
</template>
