<script setup lang="ts">
import {
    createImageCropperController,
    ImageCropper,
    ImageCropperGrid,
    ImageCropperHandle,
    ImageCropperImage,
    ImageCropperSelection,
    ImageCropperViewport,
} from '@ui-sdk/vue/image-cropper'
import { computed, onMounted, ref } from 'vue'
import {
    createUiSdkEngine,
    cropFields,
    type ImageEditorEngine,
    type ImageEditorOptions,
    imageEditorSetup,
} from '../../../../core/image-editor.ts'

/**
 * UI SDK's image cropper as the editor's engine (`createUiSdkEngine()` in the shared core), for the default interface:
 * `box` mode with eight handles, or `frame` mode (the image pans under a fixed selection) for avatars, circles and
 * Cropper's view modes 2 and 3. Resetting re-renders the cropper.
 */
const props = defineProps<{
    source: string
    options: ImageEditorOptions
    initialRatio: number | undefined
}>()

const emit = defineEmits<{
    engine: [engine: ImageEditorEngine]
    data: [data: Record<string, number>]
}>()

const controller = createImageCropperController()
const aspectRatio = ref<number | undefined>(props.initialRatio)
const renderKey = ref(0)
const setup = computed(() => imageEditorSetup(props.options))
const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

onMounted(() =>
    emit(
        'engine',
        createUiSdkEngine(controller, props.source, props.options, {
            setAspectRatio: (ratio) => {
                aspectRatio.value = ratio
            },
            reset: () => {
                aspectRatio.value = props.initialRatio
                renderKey.value++
            },
        }),
    ),
)
</script>

<template>
    <ImageCropper
        :key="renderKey"
        :aria-label="options.config.editLabel"
        :src="source"
        :controller="controller"
        :mode="setup.isFrame ? 'frame' : 'box'"
        :shape="setup.isRound ? 'circle' : 'rectangle'"
        :aspect-ratio="setup.isRound ? (aspectRatio ?? 1) : aspectRatio"
        :max-zoom="8"
        class="fi-fo-file-upload-editor-cropper"
        @crop-change="(crop) => emit('data', cropFields(crop))"
    >
        <ImageCropperViewport class="fi-fo-file-upload-editor-cropper-viewport">
            <ImageCropperImage
                alt=""
                class="fi-fo-file-upload-editor-cropper-image"
            />
            <ImageCropperSelection
                class="fi-fo-file-upload-editor-cropper-selection"
            >
                <ImageCropperGrid
                    class="fi-fo-file-upload-editor-cropper-grid"
                />
            </ImageCropperSelection>
            <template v-if="!setup.isFrame">
                <ImageCropperHandle
                    v-for="position in handles"
                    :key="position"
                    :position="position"
                    class="fi-fo-file-upload-editor-cropper-handle"
                />
            </template>
        </ImageCropperViewport>
    </ImageCropper>
</template>
