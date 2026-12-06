<script setup lang="ts">
import type { ComponentNode } from '../../../../core/types.ts'
import FieldWrapper from '../FieldWrapper.vue'
import InputWrapper from '../InputWrapper.vue'
import LazyEditor from './LazyEditor.vue'

/** `RichEditor`, with the markup of its `toEmbeddedHtml()`: a group with the toolbar and the editable content. */
defineProps<{ node: ComponentNode }>()

const load = () => import('./RichEditorContent.vue')
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <InputWrapper
            :node="node"
            :class="node.props.wrapperAttributes?.class"
            :style="node.props.wrapperAttributes?.style ?? undefined"
        >
            <LazyEditor :node="node" :load="load" />
        </InputWrapper>
    </FieldWrapper>
</template>
