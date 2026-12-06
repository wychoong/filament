<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { computed, markRaw, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import {
    applyRichEditorState,
    createRichEditor,
    isRichToolActive,
    type RichEditorTool,
    runRichTool,
} from '../../../../core/editors/rich-editor.ts'
import type { ComponentNode } from '../../../../core/types.ts'
import { useFieldState } from '../../../context.ts'
import Icon from '../../Icon.vue'
import Tooltip from '../../Tooltip.vue'
import { useAccessibilityAttributes, useLiveUpdates } from '../field.ts'

/**
 * The rich editor's content: TipTap with Filament's extensions, created by the shared core (`createRichEditor()`), in
 * this chunk, and the toolbar of the field's tools (each running its `jsHandler()` against the editor). The editor is
 * kept out of Vue's reactivity (`markRaw`); a transaction counter re-renders the toolbar's active states.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<
    Record<string, unknown> | string | null
>(() => props.node.statePath)
const live = useLiveUpdates(() => props.node)
const accessibility = useAccessibilityAttributes(() => props.node)
const content = ref<HTMLDivElement | null>(null)
const editor = shallowRef<Editor | null>(null)
const updatedAt = ref(0)
const isLoading = ref(true)

watch(
    [content, () => p.value.isDisabled],
    ([element], _previous, onCleanup) => {
        if (!element) {
            return
        }

        let isCancelled = false

        void createRichEditor({
            element,
            props: p.value,
            componentKey: props.node.key,
            statePath: props.node.statePath,
            accessibility: accessibility.value,
            state: state.value,
            onUpdate: (document) => {
                const previous = state.value

                setState(document)
                live.onChange(previous)
            },
            onTransaction: () => {
                updatedAt.value = Date.now()
            },
            onBlur: () => live.onBlur(),
            isCancelled: () => isCancelled,
        }).then((instance) => {
            if (instance) {
                editor.value = markRaw(instance)
                isLoading.value = false
            }
        })

        onCleanup(() => {
            isCancelled = true
            editor.value?.destroy()
            editor.value = null
        })
    },
    { flush: 'post' },
)

// A state changed elsewhere (a server refresh, a reset) replaces the document.
watch(state, (value) => applyRichEditorState(editor.value, value))

onBeforeUnmount(() => {
    editor.value?.destroy()
    editor.value = null
})

const toolbar = computed(() => (p.value.toolbar ?? []) as RichEditorTool[][])

const isActive = (tool: RichEditorTool) => {
    void updatedAt.value

    return isRichToolActive(editor.value, tool)
}

const run = (tool: RichEditorTool, event: MouseEvent) =>
    runRichTool(editor.value, tool, event.currentTarget as HTMLElement, 'Vue')
</script>

<template>
    <div
        :aria-labelledby="`${p.id}-label`"
        :id="p.id"
        role="group"
        :inert="isLoading || undefined"
        class="fi-async-component-content"
    >
        <div
            v-if="toolbar.length > 0"
            :class="[
                'fi-fo-rich-editor-toolbar',
                { 'fi-fo-rich-editor-sticky-toolbar': p.hasStickyToolbar },
            ]"
            data-rich-editor-toolbar="main"
            role="toolbar"
            :aria-label="p.toolbarLabel"
        >
            <div
                v-for="(group, groupIndex) in toolbar"
                :key="groupIndex"
                class="fi-fo-rich-editor-toolbar-group"
            >
                <template v-for="tool in group" :key="tool.name">
                    <Tooltip
                        v-if="tool.isLabelHidden && tool.label"
                        :content="tool.label"
                    >
                        <template #trigger="{ props: triggerProps }">
                            <button
                                v-bind="triggerProps"
                                type="button"
                                tabindex="-1"
                                :data-rich-editor-tool="tool.name"
                                :aria-label="tool.label ?? undefined"
                                :aria-pressed="
                                    tool.isToggle
                                        ? isActive(tool)
                                            ? 'true'
                                            : 'false'
                                        : undefined
                                "
                                :disabled="
                                    tool.isDisabledWhenNotActive
                                        ? !isActive(tool)
                                        : undefined
                                "
                                :class="[
                                    tool.attributes.class,
                                    {
                                        'fi-active':
                                            tool.hasActiveStyling &&
                                            isActive(tool),
                                    },
                                ]"
                                @mousedown.prevent
                                @click="run(tool, $event)"
                            >
                                <Icon :icon="tool.icon" />
                            </button>
                        </template>
                    </Tooltip>
                    <span v-else style="display: contents">
                        <button
                            type="button"
                            tabindex="-1"
                            :data-rich-editor-tool="tool.name"
                            :aria-label="tool.label ?? undefined"
                            :aria-pressed="
                                tool.isToggle
                                    ? isActive(tool)
                                        ? 'true'
                                        : 'false'
                                    : undefined
                            "
                            :disabled="
                                tool.isDisabledWhenNotActive
                                    ? !isActive(tool)
                                    : undefined
                            "
                            :class="[
                                tool.attributes.class,
                                {
                                    'fi-active':
                                        tool.hasActiveStyling && isActive(tool),
                                },
                            ]"
                            @mousedown.prevent
                            @click="run(tool, $event)"
                        >
                            <Icon :icon="tool.icon" />
                            <span
                                v-if="!tool.isLabelHidden"
                                class="fi-fo-rich-editor-tool-label"
                                >{{ tool.label }}</span
                            >
                        </button>
                    </span>
                </template>
            </div>
        </div>

        <div :class="p.mainClass ?? 'fi-fo-rich-editor-main'">
            <div ref="content" class="fi-fo-rich-editor-content fi-prose" />
        </div>
    </div>
</template>
