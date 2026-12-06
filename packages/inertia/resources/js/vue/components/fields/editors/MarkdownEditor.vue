<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../../core/types.ts'
import FieldWrapper from '../FieldWrapper.vue'
import InputWrapper from '../InputWrapper.vue'
import LazyEditor from './LazyEditor.vue'

/** `MarkdownEditor`: EasyMDE inside the input wrapper, or, when disabled, the state rendered as sanitised HTML. */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const load = () => import('./MarkdownEditorContent.vue')
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <div
            v-if="p.isDisabled"
            :id="p.id"
            role="group"
            :aria-labelledby="`${p.id}-label`"
            :tabindex="p.maxHeight ? 0 : undefined"
            :class="[p.wrapperClass, 'fi-disabled fi-prose']"
            :style="{
                ...(p.minHeight ? { '--min-height': p.minHeight } : {}),
                ...(p.maxHeight ? { '--max-height': p.maxHeight } : {}),
            }"
        >
            <div v-if="p.disabledHtml" v-html="p.disabledHtml" />
            <span v-else class="fi-fo-markdown-editor-placeholder">{{
                p.placeholder
            }}</span>
        </div>
        <InputWrapper v-else :node="node" :class="p.wrapperClass">
            <LazyEditor :node="node" :load="load" />
        </InputWrapper>
    </FieldWrapper>
</template>
