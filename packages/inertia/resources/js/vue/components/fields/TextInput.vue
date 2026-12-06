<script setup lang="ts">
import { computed, ref } from 'vue'
import { applyMask } from '../../../core/mask.ts'
import { plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import {
    toInputValue,
    useAccessibilityAttributes,
    useInlineAffixes,
    useLiveUpdates,
} from './field.ts'

const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<string | number | null>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const affixes = useInlineAffixes(() => props.node)
const isPasswordRevealed = ref(false)
const isPasswordRevealable = computed(() => Boolean(p.value.isPasswordRevealable))
const mask = computed(() => p.value.mask as string | { code: string } | null | undefined)
const datalistOptions = computed<string[]>(() =>
    !p.value.isDisabled && !p.value.isReadOnly ? (p.value.datalistOptions ?? []) : [],
)

const type = computed(() =>
    isPasswordRevealable.value
        ? isPasswordRevealed.value
            ? 'text'
            : 'password'
        : mask.value
          ? 'text'
          : (p.value.type ?? 'text'),
)

const clientActions = computed(() =>
    isPasswordRevealable.value
        ? {
              showPassword: () => {
                  isPasswordRevealed.value = true
              },
              hidePassword: () => {
                  isPasswordRevealed.value = false
              },
              isHidden: (clientAction: string | null) =>
                  (clientAction === 'showPassword' && isPasswordRevealed.value) ||
                  (clientAction === 'hidePassword' && !isPasswordRevealed.value),
          }
        : undefined,
)

const onInput = (event: Event) => {
    const input = event.target as HTMLInputElement
    const previous = value.value
    const next = mask.value ? applyMask(mask.value, input.value) : input.value

    setValue(next)

    // A controlled input: keep the element showing the state (a mask may have changed what was typed).
    if (input.value !== next) {
        input.value = next
    }

    live.onChange(previous)
}
</script>

<template>
    <FieldWrapper :node="node">
        <InputWrapper :node="node" class="fi-fo-text-input" :client-actions="clientActions">
            <input
                v-bind="accessibilityAttributes"
                :id="p.id"
                :type="type"
                :class="[
                    'fi-input',
                    {
                        'fi-input-has-inline-prefix': affixes.hasInlinePrefix,
                        'fi-input-has-inline-suffix': affixes.hasInlineSuffix,
                        'fi-revealable': isPasswordRevealable,
                    },
                ]"
                :value="toInputValue(value)"
                :autocapitalize="p.autocapitalize ?? undefined"
                :autocomplete="p.autocomplete === false ? 'off' : (p.autocomplete ?? undefined)"
                :autofocus="p.isAutofocused"
                :disabled="p.isDisabled"
                :inputmode="p.inputMode ?? undefined"
                :list="datalistOptions.length ? `${p.id}-list` : undefined"
                :max="p.maxValue ?? undefined"
                :maxlength="p.maxLength ?? undefined"
                :min="p.minValue ?? undefined"
                :minlength="p.minLength ?? undefined"
                :placeholder="p.placeholder ? plainText(p.placeholder) : undefined"
                :readonly="p.isReadOnly"
                :required="p.isRequired && !p.isDisabled && !p.isReadOnly"
                :step="p.step ?? undefined"
                @input="onInput"
                @blur="live.onBlur"
            />
        </InputWrapper>

        <datalist v-if="datalistOptions.length > 0" :id="`${p.id}-list`">
            <option v-for="option in datalistOptions" :key="option" :value="option" />
        </datalist>
    </FieldWrapper>
</template>
