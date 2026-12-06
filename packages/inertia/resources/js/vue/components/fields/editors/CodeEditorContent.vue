<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { createCodeEditor } from '../../../../core/editors/code-editor.ts'
import type { ComponentNode } from '../../../../core/types.ts'
import { useFieldState } from '../../../context.ts'
import { useAccessibilityAttributes, useLiveUpdates } from '../field.ts'

/** The code editor's content: CodeMirror 6, created by the shared core (`createCodeEditor()`), in this chunk. */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<string | null>(
    () => props.node.statePath,
)
const live = useLiveUpdates(() => props.node)
const accessibility = useAccessibilityAttributes(() => props.node)
const parent = ref<HTMLDivElement | null>(null)
let editor: ReturnType<typeof createCodeEditor> | null = null

watch(
    [parent, () => p.value.isDisabled, () => p.value.language],
    ([element], _previous, onCleanup) => {
        if (!element) {
            return
        }

        const created = createCodeEditor({
            parent: element,
            props: p.value,
            accessibility: accessibility.value,
            doc: state.value ?? '',
            onChange: (doc) => {
                const previous = state.value

                setState(doc)
                live.onChange(previous)
            },
            onBlur: () => live.onBlur(),
        })

        editor = created
        onCleanup(() => {
            created.destroy()
            editor = null
        })
    },
    { flush: 'post' },
)

// A state changed elsewhere (a server refresh, a reset) replaces the document.
watch(state, (value) => editor?.setDoc(value ?? ''))

onBeforeUnmount(() => editor?.destroy())
</script>

<template>
    <div
        ref="parent"
        :id="p.id"
        role="group"
        :aria-labelledby="`${p.id}-label`"
        class="fi-async-component-content"
    />
</template>
