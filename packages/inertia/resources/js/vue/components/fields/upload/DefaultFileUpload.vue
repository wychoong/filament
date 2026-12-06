<script setup lang="ts">
import {
    FileInput,
    FileInputDropzone,
    FileInputTrigger,
} from '@ui-sdk/vue/file-input'
import {
    type Component,
    computed,
    onMounted,
    onScopeDispose,
    shallowRef,
    watch,
} from 'vue'
import { formatFileSize } from '../../../../core/fields.ts'
import {
    createDefaultFileUpload,
    filePondOnlyOptionsWarning,
    loadUploadLabels,
    uploadEntryDetails,
} from '../../../../core/file-upload.ts'
import { isFilled, plainText } from '../../../../core/text.ts'
import type { ComponentNode } from '../../../../core/types.ts'
import { useFieldError } from '../../../context.ts'
import { SortableItem, SortableList, withoutRole } from '../../../sortable.ts'
import Icon from '../../Icon.vue'
import FieldWrapper from '../FieldWrapper.vue'
import { useAccessibilityAttributes } from '../field.ts'
import { useUploadContext } from './use-upload-context.ts'

/**
 * The default upload interface, built on UI SDK's file input, with the markup of the Blade field's default interface
 * (`fi-fo-file-upload-dropzone`, `fi-fo-file-upload-items`). Adding, uploading, removing, reordering and editing are
 * the shared core's (`createDefaultFileUpload()`); the image editor (UI SDK's cropper) is its own chunk.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const error = useFieldError(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const { context } = useUploadContext(() => props.node)
const loadImageEditorModule = () => import('../../../../core/image-editor.ts')
const upload = createDefaultFileUpload(
    () => ({ props: p.value, context: context() }),
    loadImageEditorModule,
)
const state = shallowRef(upload.getState())

onScopeDispose(
    upload.subscribe(() => {
        state.value = upload.getState()
    }),
)

const localeLabels = shallowRef<{ browse: string; remove: string } | null>(null)

watch(
    () => p.value.locale as string | undefined,
    (locale) => {
        void loadUploadLabels(locale).then((labels) => {
            localeLabels.value = labels
        })
    },
    { immediate: true },
)

onMounted(() => {
    const warning = filePondOnlyOptionsWarning(
        props.node.statePath,
        p.value.filePondOnlyOptions ?? [],
    )

    if (warning) {
        console.warn(warning)
    }
})

const isDisabled = computed(() => Boolean(p.value.isDisabled))
const editor = computed(() => p.value.imageEditor ?? null)
const files = computed(() => context().files)
const entries = computed(() => {
    void state.value

    return upload.entries()
})
const canAddMore = computed(() => {
    void entries.value

    return upload.canAddMore()
})
const isReorderingFiles = computed(() => {
    void files.value

    return upload.isReorderingFiles()
})
const removeLabel = computed(
    () => p.value.labels?.remove ?? localeLabels.value?.remove ?? 'Remove',
)

const onValueChange = (value: File[]) => {
    if (value.length) {
        void upload.addFiles(value)
    }
}

const ImageEditor = shallowRef<Component | null>(null)

watch(
    () => state.value.editing,
    (editing) => {
        if (editing && !ImageEditor.value) {
            void import('./ImageEditor.vue').then((module) => {
                ImageEditor.value = module.default
            })
        }
    },
)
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
                },
            ]"
        >
            <div class="fi-fo-file-upload-input-ctn">
                <FileInput
                    :multiple="Boolean(p.isMultiple)"
                    :accept="p.acceptedFileTypes ?? undefined"
                    :disabled="isDisabled || !canAddMore"
                    :value="[]"
                    @value-change="onValueChange"
                    @reject="
                        (rejected) =>
                            upload.setRejections(
                                rejected.map(
                                    (rejection) => rejection.file.name,
                                ),
                            )
                    "
                >
                    <!-- The avatar layout's round panel shows the image once there is one, as FilePond's circle does. -->
                    <FileInputDropzone
                        v-if="!(p.isAvatar && entries.length > 0)"
                        :paste-target="
                            p.isPasteable && !isDisabled
                                ? 'document'
                                : undefined
                        "
                    >
                        <template
                            #render="{ props: dropzoneProps, state: dropzone }"
                        >
                            <div
                                v-bind="dropzoneProps"
                                :class="[
                                    'fi-fo-file-upload-dropzone',
                                    {
                                        'fi-dragging': dropzone.dragging,
                                        'fi-invalid':
                                            dropzone.dragReject ||
                                            Boolean(error),
                                        'fi-disabled': isDisabled,
                                    },
                                ]"
                            >
                                <Icon
                                    :icon="p.icons?.upload"
                                    class="fi-fo-file-upload-dropzone-icon"
                                />
                                <span
                                    class="fi-fo-file-upload-dropzone-label"
                                    >{{
                                        isFilled(p.placeholder)
                                            ? plainText(p.placeholder)
                                            : ''
                                    }}</span
                                >
                                <FileInputTrigger
                                    v-if="!isDisabled"
                                    v-bind="accessibilityAttributes"
                                    :aria-labelledby="`${p.id}-label`"
                                    class="fi-link fi-size-sm fi-fo-file-upload-trigger"
                                >
                                    <span class="fi-link-label">{{
                                        p.labels?.browse ??
                                        localeLabels?.browse ??
                                        'Browse'
                                    }}</span>
                                </FileInputTrigger>
                            </div>
                        </template>
                    </FileInputDropzone>
                </FileInput>

                <ul v-if="entries.length > 0" class="fi-fo-file-upload-items">
                    <SortableList
                        :ids="entries.map((entry) => entry.key)"
                        :is-enabled="isReorderingFiles"
                        :get-label="
                            (key: string) =>
                                entries.find((entry) => entry.key === key)
                                    ?.name ?? key
                        "
                        @reorder="(keys: string[]) => upload.reorder(keys)"
                    >
                        <SortableItem
                            v-for="entry in entries"
                            :id="entry.key"
                            :key="entry.key"
                            v-slot="sortable"
                            :is-disabled="!(entry.key in files)"
                        >
                            <li
                                :ref="
                                    (element) => {
                                        sortable.itemRef(element)
                                        sortable.handleRef(element)
                                    }
                                "
                                :class="[
                                    'fi-fo-file-upload-item',
                                    {
                                        'fi-uploading': entry.progress !== null,
                                        'fi-invalid': Boolean(entry.error),
                                        'fi-sortable-ghost':
                                            sortable.isDragging,
                                    },
                                ]"
                                v-bind="withoutRole(sortable.handleAttributes)"
                            >
                                <img
                                    v-if="
                                        p.isPreviewable &&
                                        entry.url &&
                                        (entry.type ?? '').startsWith('image/')
                                    "
                                    :src="entry.url"
                                    alt=""
                                    class="fi-fo-file-upload-item-preview"
                                />
                                <Icon
                                    v-else
                                    :icon="p.icons?.file"
                                    class="fi-fo-file-upload-item-icon"
                                />

                                <div class="fi-fo-file-upload-item-info">
                                    <span class="fi-fo-file-upload-item-name">{{
                                        entry.name
                                    }}</span>
                                    <span
                                        class="fi-fo-file-upload-item-details"
                                        >{{
                                            uploadEntryDetails(
                                                entry,
                                                p.uploadingMessage,
                                                formatFileSize,
                                            )
                                        }}</span
                                    >
                                    <div
                                        v-if="entry.progress !== null"
                                        class="fi-fo-file-upload-item-progress"
                                        role="progressbar"
                                        aria-valuemin="0"
                                        aria-valuemax="100"
                                        :aria-valuenow="
                                            Math.round(entry.progress * 100)
                                        "
                                    >
                                        <div
                                            :style="{
                                                width: `${Math.round(entry.progress * 100)}%`,
                                            }"
                                        />
                                    </div>
                                </div>

                                <div class="fi-fo-file-upload-item-actions">
                                    <a
                                        v-if="
                                            p.isOpenable &&
                                            (entry.openableUrl ?? entry.url)
                                        "
                                        :href="
                                            entry.openableUrl ??
                                            entry.url ??
                                            undefined
                                        "
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        :title="p.labels?.open"
                                        :aria-label="p.labels?.open"
                                        class="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                    >
                                        <Icon :icon="p.icons?.open" size="sm" />
                                    </a>
                                    <a
                                        v-if="
                                            p.isDownloadable &&
                                            (entry.downloadableUrl ?? entry.url)
                                        "
                                        :href="
                                            entry.downloadableUrl ??
                                            entry.url ??
                                            undefined
                                        "
                                        :download="entry.name"
                                        :title="p.labels?.download"
                                        :aria-label="p.labels?.download"
                                        class="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                    >
                                        <Icon
                                            :icon="p.icons?.download"
                                            size="sm"
                                        />
                                    </a>
                                    <button
                                        v-if="
                                            editor?.isExplicitlyEnabled &&
                                            !isDisabled &&
                                            entry.progress === null &&
                                            !entry.error &&
                                            (entry.type ?? '').startsWith(
                                                'image/',
                                            )
                                        "
                                        type="button"
                                        :title="editor.editLabel"
                                        :aria-label="`${editor.editLabel}: ${entry.name}`"
                                        class="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                        @click="upload.edit(entry)"
                                    >
                                        <Icon :icon="p.icons?.edit" size="sm" />
                                    </button>
                                    <button
                                        v-if="p.isDeletable && !isDisabled"
                                        type="button"
                                        :title="removeLabel"
                                        :aria-label="`${removeLabel}: ${entry.name}`"
                                        class="fi-icon-btn fi-size-sm fi-color fi-color-danger"
                                        @click="upload.remove(entry)"
                                    >
                                        <Icon
                                            :icon="p.icons?.remove"
                                            size="sm"
                                        />
                                    </button>
                                </div>
                            </li>
                        </SortableItem>
                    </SortableList>
                </ul>
            </div>

            <p
                v-if="state.rejections.length > 0"
                role="alert"
                class="fi-fo-file-upload-error-message"
            >
                {{ state.rejections.join(', ') }}
            </p>

            <component
                :is="ImageEditor"
                v-if="state.editing && editor && ImageEditor"
                :options="{
                    file: state.editing.file,
                    config: editor,
                    aspectRatios: p.imageEditorAspectRatios ?? {},
                    hasCircleCropper: Boolean(p.hasCircleCropper),
                    isAvatar: Boolean(p.isAvatar),
                    viewportWidth: p.imageEditorViewportWidth ?? null,
                    viewportHeight: p.imageEditorViewportHeight ?? null,
                    mode: p.imageEditorMode ?? 1,
                    emptyFillColor: p.imageEditorEmptyFillColor ?? null,
                }"
                engine="ui-sdk"
                :labels="{
                    save: p.labels?.save,
                    cancel: p.labels?.cancel,
                    reset: p.labels?.reset,
                }"
                @save="upload.saveEdited"
                @cancel="upload.cancelEditing"
            />
        </div>
    </FieldWrapper>
</template>
