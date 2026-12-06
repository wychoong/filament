<script setup lang="ts">
import type { ComponentNode } from '../../../../core/types.ts'
import FieldWrapper from '../FieldWrapper.vue'
import InputWrapper from '../InputWrapper.vue'
import LazyEditor from './LazyEditor.vue'

/** `CodeEditor`: CodeMirror 6 inside the input wrapper. */
defineProps<{ node: ComponentNode }>()

const load = () => import('./CodeEditorContent.vue')
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <InputWrapper :node="node" :class="node.props.wrapperClass">
            <LazyEditor :node="node" :load="load" />
        </InputWrapper>
    </FieldWrapper>
</template>
