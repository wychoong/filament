<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import {
    aspectRatioValue,
    chunk,
    type ImageEditorEngine,
    type ImageEditorOptions,
    imageEditorSetup,
} from '../../../../core/image-editor.ts'
import Icon from '../../Icon.vue'
import Tooltip from '../../Tooltip.vue'
import CropperEngine from './CropperEngine.vue'
import ImageEditorFieldInput from './ImageEditorFieldInput.vue'
import UiSdkEngine from './UiSdkEngine.vue'

/**
 * Filament's image editor markup (`fi-fo-file-upload-editor`), loaded on demand, around Filament's Cropper.js editor
 * (the FilePond interface) or UI SDK's image cropper (the default interface): the control panel when `imageEditor()`
 * was enabled explicitly, or only the image and the save and cancel buttons when it opens to fix an aspect ratio.
 */
const props = defineProps<{
    options: ImageEditorOptions
    engine: 'cropper' | 'ui-sdk'
    labels: { save: string; cancel: string; reset: string }
}>()

const emit = defineEmits<{ save: [file: File]; cancel: [] }>()

const source = ref<string | null>(null)
const fields = ref<Record<string, number>>({})
const currentRatio = ref<string | null>(null)
const isSaving = ref(false)
const activeEngine = shallowRef<ImageEditorEngine | null>(null)
const setup = computed(() => imageEditorSetup(props.options))
const config = computed(() => props.options.config)

watch(
    () => props.options.file,
    (file, _previous, onCleanup) => {
        const url = URL.createObjectURL(file)

        source.value = url
        onCleanup(() => URL.revokeObjectURL(url))
    },
    { immediate: true },
)

onBeforeUnmount(() => {
    if (source.value) {
        URL.revokeObjectURL(source.value)
    }
})

const save = async () => {
    if (!activeEngine.value || isSaving.value) {
        return
    }

    isSaving.value = true

    try {
        const edited = await activeEngine.value.save()

        if (edited) {
            emit('save', edited)
        }
    } finally {
        isSaving.value = false
    }
}

const setRatio = (label: string, ratio: number | 'NaN') => {
    currentRatio.value = label
    activeEngine.value?.setAspectRatio(aspectRatioValue(ratio))
}
</script>

<template>
    <div
        role="dialog"
        aria-modal="true"
        :aria-label="config.editLabel"
        :class="[
            'fi-fo-file-upload-editor',
            {
                'fi-fo-file-upload-editor-circle-cropper':
                    options.hasCircleCropper,
                'fi-fo-file-upload-editor-crop-only':
                    !config.isExplicitlyEnabled,
            },
        ]"
        @keydown.esc.stop="emit('cancel')"
    >
        <div
            aria-hidden="true"
            class="fi-fo-file-upload-editor-overlay"
            @click="emit('cancel')"
        />
        <div class="fi-fo-file-upload-editor-window">
            <div class="fi-fo-file-upload-editor-image-ctn">
                <template v-if="source">
                    <CropperEngine
                        v-if="engine === 'cropper'"
                        :source="source"
                        :options="options"
                        @engine="(created) => (activeEngine = created)"
                        @data="(data) => (fields = data)"
                    />
                    <UiSdkEngine
                        v-else
                        :source="source"
                        :options="options"
                        :initial-ratio="setup.initialRatio"
                        @engine="(created) => (activeEngine = created)"
                        @data="(data) => (fields = data)"
                    />
                </template>
            </div>

            <div class="fi-fo-file-upload-editor-control-panel">
                <div
                    v-if="config.isExplicitlyEnabled"
                    class="fi-fo-file-upload-editor-control-panel-main"
                >
                    <div class="fi-fo-file-upload-editor-control-panel-group">
                        <label v-for="field in config.fields" :key="field.key">
                            <div class="fi-input-wrp">
                                <div
                                    class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label"
                                >
                                    <span class="fi-input-wrp-label">{{
                                        field.label
                                    }}</span>
                                </div>
                                <div class="fi-input-wrp-content-ctn">
                                    <ImageEditorFieldInput
                                        :value="fields[field.key]"
                                        @commit="
                                            (value) =>
                                                activeEngine?.setField(
                                                    field.key,
                                                    value,
                                                )
                                        "
                                    />
                                </div>
                                <div
                                    class="fi-input-wrp-suffix fi-input-wrp-suffix-has-label"
                                >
                                    <span class="fi-input-wrp-label">{{
                                        field.unit
                                    }}</span>
                                </div>
                            </div>
                        </label>
                    </div>

                    <div class="fi-fo-file-upload-editor-control-panel-group">
                        <div
                            v-for="(group, groupIndex) in config.actions"
                            :key="groupIndex"
                            class="fi-btn-group"
                        >
                            <Tooltip
                                v-for="action in group"
                                :key="action.handler"
                                :content="action.label"
                            >
                                <template #trigger="{ props: triggerProps }">
                                    <button
                                        v-bind="triggerProps"
                                        type="button"
                                        :aria-label="action.label"
                                        class="fi-btn"
                                        @click.prevent="
                                            activeEngine?.run(action.handler)
                                        "
                                    >
                                        <Icon :icon="action.icon" />
                                    </button>
                                </template>
                            </Tooltip>
                        </div>
                    </div>

                    <div
                        v-if="setup.ratios.length > 0"
                        class="fi-fo-file-upload-editor-control-panel-group"
                    >
                        <div
                            class="fi-fo-file-upload-editor-control-panel-group-title"
                        >
                            {{ config.aspectRatiosLabel }}
                        </div>
                        <div
                            v-for="(ratiosChunk, chunkIndex) in chunk(
                                setup.ratios,
                                5,
                            )"
                            :key="chunkIndex"
                            class="fi-btn-group"
                        >
                            <Tooltip
                                v-for="[label, ratio] in ratiosChunk"
                                :key="label"
                                :content="
                                    config.setAspectRatioLabel.replace(
                                        ':ratio',
                                        label,
                                    )
                                "
                            >
                                <template #trigger="{ props: triggerProps }">
                                    <button
                                        v-bind="triggerProps"
                                        type="button"
                                        :class="[
                                            'fi-btn',
                                            {
                                                'fi-active':
                                                    currentRatio === label,
                                            },
                                        ]"
                                        @click.prevent="setRatio(label, ratio)"
                                    >
                                        {{ label }}
                                    </button>
                                </template>
                            </Tooltip>
                        </div>
                    </div>

                    <div
                        class="fi-fo-file-upload-editor-control-panel-reset-action-ctn"
                    >
                        <button
                            type="button"
                            :class="config.resetClass"
                            @click.prevent="activeEngine?.reset()"
                        >
                            <span class="fi-link-label">{{
                                labels.reset
                            }}</span>
                        </button>
                    </div>
                </div>

                <div class="fi-fo-file-upload-editor-control-panel-footer">
                    <template
                        v-for="button in config.isExplicitlyEnabled
                            ? ['cancel', 'save']
                            : ['save', 'cancel']"
                        :key="button"
                    >
                        <button
                            v-if="button === 'save'"
                            type="button"
                            :class="config.saveClass"
                            :disabled="isSaving"
                            @click.prevent="save"
                        >
                            {{ labels.save }}
                        </button>
                        <button
                            v-else
                            type="button"
                            class="fi-btn"
                            @click.prevent="emit('cancel')"
                        >
                            {{ labels.cancel }}
                        </button>
                    </template>
                </div>
            </div>
        </div>
    </div>
</template>
