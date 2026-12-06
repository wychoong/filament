<script setup lang="ts">
import { OTPInput, OTPInputSlot } from '@ui-sdk/vue/otp-input'
import { computed, ref } from 'vue'
import {
    createOneTimeCodeSubmitter,
    oneTimeCodeValue,
} from '../../../core/fields.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * A one-time code input, with the markup of `OneTimeCodeInput::toEmbeddedHtml()`: a `fi-one-time-code-input-ctn`
 * group of `fi-one-time-code-input-digit` boxes (UI SDK's root and slots). UI SDK's OTP input supplies the behaviour
 * (one native input holding the code: typing, deleting, arrow keys, paste, autofill). The state is the code, or
 * `null` when empty; `submitOnCompletion()` submits the surrounding form once every digit is filled.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<string | number | null>(
    () => props.node.statePath,
)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const container = ref<HTMLDivElement | null>(null)
const submitter = createOneTimeCodeSubmitter(() => container.value)
const length = computed(() => Number(p.value.length ?? 6))
const isDisabled = computed(() => Boolean(p.value.isDisabled))
const isReadOnly = computed(() => Boolean(p.value.isReadOnly))
const value = computed(() => oneTimeCodeValue(state.value, length.value))

function onValueChange(code: string): void {
    const previous = state.value

    setState(code === '' ? null : code)
    live.onChange(previous)

    if (code.length < length.value) {
        submitter.reset()
    }
}
</script>

<template>
    <FieldWrapper :node="node">
        <div ref="container">
            <OTPInput
                v-bind="accessibilityAttributes"
                :id="p.id"
                :aria-label="isFilled(p.label) ? plainText(p.label) : undefined"
                :max-length="length"
                pattern="digits"
                input-mode="numeric"
                auto-complete="one-time-code"
                :autofocus="p.isAutofocused"
                :disabled="isDisabled"
                :read-only="isReadOnly"
                :required="p.isRequired && !isDisabled && !isReadOnly"
                :value="value"
                dir="ltr"
                role="group"
                :class="
                    p.containerAttributes?.class ?? 'fi-one-time-code-input-ctn'
                "
                :style="p.containerAttributes?.style ?? undefined"
                @value-change="onValueChange"
                @value-commit="
                    (code: string) =>
                        submitter.commit(
                            code,
                            length,
                            Boolean(p.shouldSubmitOnCompletion),
                        )
                "
                @focusout="live.onBlur"
            >
                <OTPInputSlot
                    v-for="index in length"
                    :key="index"
                    :index="index - 1"
                    class="fi-one-time-code-input-digit"
                />
            </OTPInput>
        </div>
    </FieldWrapper>
</template>
