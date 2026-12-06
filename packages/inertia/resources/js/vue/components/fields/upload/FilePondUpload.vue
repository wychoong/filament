<script setup lang="ts">
import {
    computed,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    watch,
} from 'vue'
import {
    createFilePond,
    filePondItemId,
    type FilePondInstance,
} from '../../../../core/file-upload-filepond.ts'
import {
    canOpenImageEditor,
    type ImageEditorConfig,
} from '../../../../core/image-editor.ts'
import type { ComponentNode } from '../../../../core/types.ts'
import { useFieldError } from '../../../context.ts'
import FieldWrapper from '../FieldWrapper.vue'
import { useAccessibilityAttributes } from '../field.ts'
import ImageEditor from './ImageEditor.vue'
import { useUploadContext } from './use-upload-context.ts'

/**
 * The FilePond flavour of the file upload field (`filepond()`), a chunk of its own with FilePond and Cropper.js:
 * FilePond is created on the input by the shared core (`createFilePond()`, with the Blade file upload's plugins and
 * options), and Filament's Cropper.js editor opens for an image FilePond edits or one without the required aspect
 * ratio. FilePond is created again when the field is disabled or enabled, or becomes multiple.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const error = useFieldError(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const { context } = useUploadContext(() => props.node)
const input = ref<HTMLInputElement | null>(null)
const uploadError = ref<string | null>(null)
const editor = computed<ImageEditorConfig | null>(
    () => p.value.imageEditor ?? null,
)
// The image open in Filament's Cropper.js editor, and the FilePond item it replaces when saved.
const editing = shallowRef<{
    file: File
    fileId: string | null
    isForAspectRatio: boolean
} | null>(null)
let pond: FilePondInstance | null = null

const create = () => {
    if (!input.value) {
        return
    }

    pond = createFilePond({
        input: input.value,
        props: p.value,
        getContext: context,
        openEditor: (file, isForAspectRatio, getPond) => {
            if (
                !editor.value ||
                p.value.isDisabled ||
                !canOpenImageEditor(
                    file,
                    editor.value,
                    Boolean(p.value.canEditSvgs),
                )
            ) {
                return false
            }

            editing.value = {
                file,
                fileId: filePondItemId(getPond(), file),
                isForAspectRatio,
            }

            return true
        },
        closeEditor: () => {
            editing.value = null
        },
        onUploadError: (message) => {
            uploadError.value = message
        },
        describedBy: accessibilityAttributes.value['aria-describedby'],
    })
}

const destroy = () => {
    pond?.destroy()
    pond = null
}

onMounted(create)
onBeforeUnmount(destroy)

watch(
    () => [p.value.isDisabled, p.value.isMultiple],
    () => {
        destroy()
        create()
    },
)

const closeEditor = () => {
    if (editing.value?.isForAspectRatio && editing.value.fileId) {
        pond?.removeFile(editing.value.fileId, { revert: true })
    }

    editing.value = null
}

const saveEditor = (file: File) => {
    if (editing.value?.fileId) {
        pond?.removeFile(editing.value.fileId, { revert: true })
    }

    editing.value = null
    void pond?.addFile(file)
}
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <div
            :id="p.id"
            role="group"
            :aria-labelledby="`${p.id}-label`"
            :class="[
                'fi-fo-file-upload',
                {
                    'fi-fo-file-upload-avatar': p.isAvatar,
                    [`fi-align-${p.alignment}`]: Boolean(p.alignment),
                    'fi-invalid': Boolean(error),
                },
            ]"
        >
            <div class="fi-fo-file-upload-input-ctn">
                <input
                    ref="input"
                    type="file"
                    :disabled="p.isDisabled"
                    :multiple="p.isMultiple"
                />
            </div>

            <p
                v-if="uploadError"
                role="alert"
                class="fi-fo-file-upload-error-message"
            >
                {{ uploadError }}
            </p>

            <ImageEditor
                v-if="editing && editor"
                :options="{
                    file: editing.file,
                    config: editor,
                    aspectRatios: p.imageEditorAspectRatios ?? {},
                    hasCircleCropper: Boolean(p.hasCircleCropper),
                    isAvatar: Boolean(p.isAvatar),
                    viewportWidth: p.imageEditorViewportWidth ?? null,
                    viewportHeight: p.imageEditorViewportHeight ?? null,
                    mode: p.imageEditorMode ?? 1,
                    emptyFillColor: p.imageEditorEmptyFillColor ?? null,
                }"
                engine="cropper"
                :labels="{
                    save: p.labels?.save,
                    cancel: p.labels?.cancel,
                    reset: p.labels?.reset,
                }"
                @save="saveEditor"
                @cancel="closeEditor"
            />
        </div>
    </FieldWrapper>
</template>
