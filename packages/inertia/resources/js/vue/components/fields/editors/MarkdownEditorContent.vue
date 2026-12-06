<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createMarkdownEditor } from '../../../../core/editors/markdown-editor.ts'
import type { ComponentNode } from '../../../../core/types.ts'
import { useFieldState } from '../../../context.ts'
import { useLiveUpdates } from '../field.ts'

/** The markdown editor's content: EasyMDE, created by the shared core (`createMarkdownEditor()`), in this chunk. */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<string | null>(
    () => props.node.statePath,
)
const live = useLiveUpdates(() => props.node)
const textarea = ref<HTMLTextAreaElement | null>(null)
let editor: ReturnType<typeof createMarkdownEditor> | null = null

onMounted(() => {
    editor = createMarkdownEditor({
        textarea: textarea.value!,
        props: p.value,
        value: state.value,
        onChange: (value) => {
            const previous = state.value

            setState(value)
            live.onChange(previous)
        },
        onBlur: () => live.onBlur(),
    })
})

watch(state, (value) => editor?.setValue(value))

onBeforeUnmount(() => {
    editor?.destroy()
    editor = null
})
</script>

<template>
    <div
        :id="p.id"
        role="group"
        :aria-labelledby="`${p.id}-label`"
        class="fi-async-component-content"
    >
        <textarea ref="textarea" />
    </div>
</template>
