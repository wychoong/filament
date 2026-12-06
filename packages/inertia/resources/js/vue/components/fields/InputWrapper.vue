<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError } from '../../context.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import AffixAction from './AffixAction.vue'
import type { ClientActionHandlers } from './field.ts'

/**
 * The markup of `Field::wrapInputHtml()`: the bordered input wrapper with its prefix and suffix, including their
 * actions. `class` and `style` given to it go to the wrapper.
 */
const props = withDefaults(
    defineProps<{
        node: ComponentNode
        clientActions?: ClientActionHandlers
        /** Overrides the field's own disabled state, for fields whose wrapper follows their input. */
        isDisabled?: boolean
    }>(),
    { clientActions: undefined, isDisabled: undefined },
)

const error = useFieldError(() => props.node.statePath)
const p = computed(() => props.node.props)

const visible = (actions: ComponentNode[] | undefined) =>
    (actions ?? []).filter(
        (action) =>
            !props.clientActions?.isHidden?.(
                (action as { clientAction?: string | null }).clientAction ?? null,
            ),
    )

const prefixActions = computed(() => visible(p.value.prefixActions))
const suffixActions = computed(() => visible(p.value.suffixActions))
const hasPrefix = computed(
    () =>
        (p.value.prefixActions ?? []).length > 0 ||
        Boolean(p.value.prefixIcon) ||
        isFilled(p.value.prefixLabel),
)
const hasSuffix = computed(
    () =>
        (p.value.suffixActions ?? []).length > 0 ||
        Boolean(p.value.suffixIcon) ||
        isFilled(p.value.suffixLabel),
)
</script>

<template>
    <div
        :class="[
            'fi-input-wrp',
            { 'fi-disabled': isDisabled ?? p.isDisabled, 'fi-invalid': Boolean(error) },
        ]"
    >
        <div
            v-if="hasPrefix"
            :class="[
                'fi-input-wrp-prefix',
                'fi-input-wrp-prefix-has-content',
                { 'fi-inline': p.isPrefixInline, 'fi-input-wrp-prefix-has-label': isFilled(p.prefixLabel) },
            ]"
        >
            <div v-if="prefixActions.length > 0" class="fi-input-wrp-actions">
                <AffixAction
                    v-for="action in prefixActions"
                    :key="(action as { key?: string }).key ?? action.type"
                    :action="action"
                    :client-actions="clientActions"
                />
            </div>
            <Icon :icon="p.prefixIcon" :class="p.prefixIconClass" />
            <TextContent v-if="isFilled(p.prefixLabel)" class="fi-input-wrp-label" :text="p.prefixLabel" />
        </div>

        <div class="fi-input-wrp-content-ctn"><slot /></div>

        <div
            v-if="hasSuffix"
            :class="[
                'fi-input-wrp-suffix',
                { 'fi-inline': p.isSuffixInline, 'fi-input-wrp-suffix-has-label': isFilled(p.suffixLabel) },
            ]"
        >
            <TextContent v-if="isFilled(p.suffixLabel)" class="fi-input-wrp-label" :text="p.suffixLabel" />
            <Icon :icon="p.suffixIcon" :class="p.suffixIconClass" />
            <div v-if="suffixActions.length > 0" class="fi-input-wrp-actions">
                <AffixAction
                    v-for="action in suffixActions"
                    :key="(action as { key?: string }).key ?? action.type"
                    :action="action"
                    :client-actions="clientActions"
                />
            </div>
        </div>
    </div>
</template>
