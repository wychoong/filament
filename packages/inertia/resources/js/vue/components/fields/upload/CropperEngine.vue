<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
    createCropperEngine,
    type ImageEditorEngine,
    type ImageEditorOptions,
} from '../../../../core/image-editor.ts'

/** Filament's Cropper.js editor on the image (`createCropperEngine()` in the shared core), for the FilePond interface. */
const props = defineProps<{ source: string; options: ImageEditorOptions }>()

const emit = defineEmits<{
    engine: [engine: ImageEditorEngine | null]
    data: [data: Record<string, number>]
}>()

const image = ref<HTMLImageElement | null>(null)
let destroy: (() => void) | null = null

onMounted(() => {
    if (!image.value) {
        return
    }

    const engine = createCropperEngine(image.value, props.options, (data) =>
        emit('data', data),
    )

    destroy = engine.destroy
    emit('engine', engine)
})

onBeforeUnmount(() => {
    destroy?.()
    emit('engine', null)
})
</script>

<template>
    <!-- Cropper.js drives this image; the editor dialog is labelled. -->
    <img
        ref="image"
        :src="source"
        alt=""
        class="fi-fo-file-upload-editor-image"
    />
</template>
