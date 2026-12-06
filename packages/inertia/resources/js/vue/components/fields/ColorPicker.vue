<script setup lang="ts">
import { Popover, PopoverContent } from '@ui-sdk/vue/popover'
import { computed, ref, watch } from 'vue'
import {
    colorChangedValue,
    colorPickerTag,
    loadColorPickers,
} from '../../../core/color-picker.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import {
    useAccessibilityAttributes,
    useInlineAffixes,
    useLiveUpdates,
} from './field.ts'

/**
 * A colour picker, with the markup of `ColorPicker::toEmbeddedHtml()`: a text input, the colour preview, and the panel
 * with the picker in the field's format (hex, `rgb()`, `rgba()`, `hsl()`). The panel is a UI SDK popover (top layer,
 * dismissed by Escape or a press outside); the picker inside it is vanilla-colorful's custom element, as in Blade,
 * loaded with `core/color-picker.ts` when the panel first opens.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<string | null>(
    () => props.node.statePath,
)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const affixes = useInlineAffixes(() => props.node)
const isOpen = ref(false)
const isLoaded = ref(false)
const input = ref<HTMLInputElement | null>(null)
const tag = computed(() => colorPickerTag(p.value.format))
const isDisabled = computed(() => Boolean(p.value.isDisabled))

watch(isOpen, (open) => {
    if (open && !isLoaded.value) {
        loadColorPickers().then(() => {
            isLoaded.value = true
        })
    }
})

function open(): void {
    if (!isDisabled.value) {
        isOpen.value = true
    }
}

function close(): void {
    isOpen.value = false
    live.onBlur()
}

function onColorChanged(event: Event): void {
    const value = colorChangedValue(event)

    if (value === state.value) {
        return
    }

    const previous = state.value

    setState(value)
    live.onChange(previous)
}

function onInput(event: Event): void {
    const previous = state.value

    setState((event.target as HTMLInputElement).value || null)
    live.onChange(previous)
}

function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
        event.preventDefault()
        isOpen.value ? close() : open()
    }
}
</script>

<template>
    <FieldWrapper :node="node">
        <InputWrapper :node="node" class="fi-fo-color-picker">
            <Popover
                :open="isOpen"
                @open-change="(next: boolean) => (next ? null : close())"
            >
                <div class="fi-input-wrp-content">
                    <input
                        v-bind="accessibilityAttributes"
                        ref="input"
                        :id="p.id"
                        type="text"
                        role="combobox"
                        :aria-controls="`${p.id}-panel`"
                        :aria-expanded="isOpen ? 'true' : 'false'"
                        aria-haspopup="dialog"
                        autocomplete="off"
                        :autofocus="p.isAutofocused"
                        :disabled="isDisabled"
                        :required="p.isRequired"
                        :placeholder="
                            isFilled(p.placeholder)
                                ? plainText(p.placeholder)
                                : undefined
                        "
                        :class="[
                            'fi-input',
                            {
                                'fi-input-has-inline-prefix':
                                    affixes.hasInlinePrefix,
                                'fi-input-has-inline-suffix':
                                    affixes.hasInlineSuffix,
                            },
                        ]"
                        :value="state ?? ''"
                        @focus="open"
                        @click="open"
                        @keydown="onKeyDown"
                        @input="onInput"
                        @blur="isOpen ? null : live.onBlur()"
                    />

                    <div
                        aria-hidden="true"
                        :class="[
                            'fi-fo-color-picker-preview',
                            { 'fi-empty': !state },
                        ]"
                        :style="state ? { backgroundColor: state } : undefined"
                        @click="isDisabled ? null : isOpen ? close() : open()"
                    />

                    <PopoverContent
                        :id="`${p.id}-panel`"
                        role="dialog"
                        :aria-label="p.panelLabel"
                        :anchor="input"
                        side="bottom"
                        align="start"
                        :side-offset="8"
                        initial-focus="none"
                    >
                        <component
                            :is="tag"
                            v-if="isLoaded"
                            :color="state ?? ''"
                            @color-changed="onColorChanged"
                        />
                    </PopoverContent>
                </div>
            </Popover>
        </InputWrapper>
    </FieldWrapper>
</template>
