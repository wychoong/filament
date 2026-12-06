<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import { toInputValue, useAccessibilityAttributes, useLiveUpdates } from './field.ts'

const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<string | null>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const textarea = ref<HTMLTextAreaElement | null>(null)

watch(
    [value, () => p.value.shouldAutosize],
    async () => {
        await nextTick()

        if (!p.value.shouldAutosize || !textarea.value) {
            return
        }

        textarea.value.style.height = 'auto'
        textarea.value.style.height = `${textarea.value.scrollHeight}px`
    },
    { immediate: true },
)

const onInput = (event: Event) => {
    const previous = value.value

    setValue((event.target as HTMLTextAreaElement).value)
    live.onChange(previous)
}
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-textarea-wrp">
        <InputWrapper :node="node" class="fi-fo-textarea">
            <textarea
                v-bind="accessibilityAttributes"
                :id="p.id"
                ref="textarea"
                :class="{ 'fi-autosizable': p.shouldAutosize }"
                :value="toInputValue(value)"
                :autofocus="p.isAutofocused"
                :cols="p.cols ?? undefined"
                :disabled="p.isDisabled"
                :maxlength="p.maxLength ?? undefined"
                :minlength="p.minLength ?? undefined"
                :placeholder="p.placeholder ? plainText(p.placeholder) : undefined"
                :readonly="p.isReadOnly"
                :required="p.isRequired && !p.isDisabled"
                :rows="p.rows ?? undefined"
                @input="onInput"
                @blur="live.onBlur"
            />
        </InputWrapper>
    </FieldWrapper>
</template>
