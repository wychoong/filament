<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import {
    type MountedSlider,
    mountSlider,
    sliderConfigurationKey,
} from '../../../core/slider.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * A slider, drawn by noUiSlider as the Blade slider is (`core/slider.ts`), so Filament's slider styles (`.noUi-*`
 * inside `fi-fo-slider`) and every noUiSlider option the PHP API exposes apply as they are. noUiSlider is loaded on
 * demand, in its own chunk.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<unknown>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const element = ref<HTMLDivElement | null>(null)
const isLoading = ref(true)
let slider: MountedSlider | null = null
let mountId = 0

const unmount = () => {
    mountId++
    slider?.destroy()
    slider = null
}

watch(
    [() => sliderConfigurationKey(p.value), element],
    () => {
        unmount()

        if (!element.value) {
            return
        }

        const id = mountId

        mountSlider(element.value, toRaw(p.value), {
            start: state.value,
            accessibilityAttributes: accessibilityAttributes.value as Record<
                string,
                string | undefined
            >,
            isCancelled: () => id !== mountId,
            onChange: (next) => {
                const previous = state.value

                setState(next)
                live.onChange(previous)
                live.onBlur()
            },
        }).then((mounted) => {
            if (!mounted) {
                return
            }

            slider = mounted
            isLoading.value = false
        })
    },
    { flush: 'post' },
)

// State changed elsewhere (a hook, a reset) moves the handles.
watch(state, (next) => slider?.set(next))

onBeforeUnmount(unmount)
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-slider-wrp" label-tag="div">
        <div
            :aria-busy="isLoading ? 'true' : undefined"
            :class="[
                'fi-async-component',
                { 'fi-async-component-loading': isLoading },
            ]"
        >
            <div
                ref="element"
                :id="p.id"
                role="group"
                :aria-labelledby="`${p.id}-label`"
                :class="[
                    'fi-fo-slider',
                    'fi-async-component-content',
                    {
                        'fi-fo-slider-has-pips': Boolean(p.pipsMode),
                        'fi-fo-slider-has-tooltips': p.hasTooltips,
                        'fi-fo-slider-vertical': p.isVertical,
                    },
                ]"
            />
        </div>
    </FieldWrapper>
</template>
