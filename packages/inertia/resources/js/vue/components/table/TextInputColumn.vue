<script setup lang="ts">
import { computed } from 'vue'
import type { EditableCellProps } from '../../../core/editable-cell.ts'
import { applyMask } from '../../../core/mask.ts'
import type { ComponentNode, HtmlAttributes } from '../../../core/types.ts'
import Tooltip from '../Tooltip.vue'
import EditableAffix from './EditableAffix.vue'
import EditableFeedback from './EditableFeedback.vue'
import { useEditableCell } from './use-editable-cell.ts'

type Props = EditableCellProps & {
    type: string
    mask: string | { code: string } | null
    inputMode: string | null
    step: string | number | null
    placeholder: string | null
    prefixIcon: string | null
    prefixIconAttributes: HtmlAttributes
    prefixLabel: string | null
    isPrefixInline: boolean
    suffixIcon: string | null
    suffixIconAttributes: HtmlAttributes
    suffixLabel: string | null
    isSuffixInline: boolean
}

/**
 * A `TextInputColumn` cell with the markup of `TextInputColumn::toEmbeddedHtml()`. As `x-model.lazy`, the value is
 * saved when the input changes and loses focus, or on Enter.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props as Props)
const cell = useEditableCell(() => p.value)
const value = computed(() => {
    const state = cell.current.value.state

    return state === null || state === undefined ? '' : String(state)
})

const onInput = (event: Event) => {
    const input = event.target as HTMLInputElement
    const next = p.value.mask
        ? applyMask(p.value.mask, input.value)
        : input.value

    cell.clearError()
    cell.setState(next)

    if (input.value !== next) {
        input.value = next
    }
}

const onEnter = (event: KeyboardEvent) => {
    event.preventDefault()
    void cell.save((event.target as HTMLInputElement).value)
}
</script>

<template>
    <div
        :class="p.attributes.class ?? undefined"
        :style="p.attributes.style ?? undefined"
    >
        <div
            :class="[
                'fi-input-wrp',
                {
                    'fi-disabled': cell.isDisabled.value,
                    'fi-invalid': cell.current.value.error !== undefined,
                },
            ]"
            @click.prevent.stop
        >
            <EditableAffix
                side="prefix"
                :icon="p.prefixIcon"
                :icon-attributes="p.prefixIconAttributes"
                :label="p.prefixLabel"
                :is-inline="p.isPrefixInline"
            />

            <div class="fi-input-wrp-content-ctn">
                <Tooltip :content="cell.tooltip.value">
                    <template #trigger="{ props: triggerProps }">
                        <input
                            v-bind="{
                                ...triggerProps,
                                ...cell.accessibility.value,
                            }"
                            :class="p.inputAttributes?.class ?? undefined"
                            :style="p.inputAttributes?.style ?? undefined"
                            :type="p.type"
                            :inputmode="(p.inputMode ?? undefined) as any"
                            :step="p.step ?? undefined"
                            :placeholder="p.placeholder ?? undefined"
                            :disabled="cell.isDisabled.value"
                            :value="value"
                            @input="onInput"
                            @blur="
                                cell.save(
                                    ($event.target as HTMLInputElement).value,
                                )
                            "
                            @keydown.enter="onEnter"
                        />
                    </template>
                </Tooltip>
            </div>

            <EditableAffix
                side="suffix"
                :icon="p.suffixIcon"
                :icon-attributes="p.suffixIconAttributes"
                :label="p.suffixLabel"
                :is-inline="p.isSuffixInline"
            />
        </div>

        <EditableFeedback
            :state="cell.current.value"
            :error-id="cell.errorId"
        />
    </div>
</template>
