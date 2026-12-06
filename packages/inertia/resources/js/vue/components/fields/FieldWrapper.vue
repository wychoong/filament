<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError } from '../../context.ts'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'

/**
 * The markup of `Field::wrapEmbeddedHtml()`: label column, content column, child schemas around them (helper text is
 * the `below_content` schema) and the validation message. Slots: the content (default), and `labelPrefix` /
 * `labelSuffix` inside the label (an inline checkbox's input).
 */
const props = withDefaults(
    defineProps<{
        node: ComponentNode
        labelTag?: 'label' | 'div'
        /** The error to show instead of the field's own, for a group showing its fields' first error. */
        error?: string | null
    }>(),
    { labelTag: 'label', error: undefined },
)

const slots = useSlots()
const ownError = useFieldError(() => props.node.statePath)
const error = computed(() => (props.error !== undefined ? props.error : ownError.value))
const p = computed(() => props.node.props)
const schemas = computed(() => props.node.schemas ?? {})
const hasLabel = computed(() => isFilled(p.value.label))
const labelAttributes = computed(() =>
    props.labelTag === 'label' ? { for: p.value.id } : { id: `${p.value.id}-label` },
)
const hasLabelSchemas = computed(() =>
    ['above_label', 'below_label', 'before_label', 'after_label'].some((name) => schemas.value[name]),
)
const hasAffixes = computed(() => Boolean(slots.labelPrefix || slots.labelSuffix))
const hasBeforeContent = computed(() => Boolean(schemas.value.before_content))
const hasAfterContent = computed(() => Boolean(schemas.value.after_content))
</script>

<template>
    <!-- `filament-forms::plain-field-wrapper` (fields fused in a group): a visually hidden label and the content only. -->
    <div v-if="p.isPlainWrapper" data-field-wrapper="" class="fi-fo-field">
        <TextContent
            v-if="hasLabel"
            :tag="labelTag"
            v-bind="labelAttributes"
            class="fi-fo-field-label fi-sr-only"
            :text="p.label"
        />
        <slot />
    </div>
    <div
        v-else
        data-field-wrapper=""
        :class="['fi-fo-field', { 'fi-fo-field-has-inline-label': p.hasInlineLabel }]"
    >
        <TextContent
            v-if="hasLabel && p.isLabelHidden"
            :tag="labelTag"
            v-bind="labelAttributes"
            class="fi-fo-field-label fi-sr-only"
            :text="p.label"
        />

        <div
            v-if="(hasLabel && !p.isLabelHidden) || p.hasInlineLabel || hasLabelSchemas || hasAffixes"
            :class="['fi-fo-field-label-col', { 'fi-vertical-align-start': p.hasInlineLabel }]"
        >
            <Schema :schema="schemas.above_label" />

            <div class="fi-fo-field-label-ctn">
                <Schema :schema="schemas.before_label" />

                <component
                    :is="labelTag"
                    v-if="(hasLabel && !p.isLabelHidden) || hasAffixes"
                    v-bind="labelAttributes"
                    class="fi-fo-field-label"
                >
                    <slot name="labelPrefix" />

                    <span v-if="hasLabel && !p.isLabelHidden" class="fi-fo-field-label-content">
                        <TextContent :text="p.label" />
                        <template v-if="p.isMarkedAsRequired && !p.isDisabled">
                            <sup aria-hidden="true" class="fi-fo-field-label-required-mark">*</sup>
                            <span v-if="p.shouldRenderRequiredMarkDescription" class="fi-sr-only">
                                {{ ' ' }}{{ p.requiredMarkLabel }}
                            </span>
                        </template>
                    </span>

                    <slot name="labelSuffix" />
                </component>

                <Schema :schema="schemas.after_label" />
            </div>

            <Schema :schema="schemas.below_label" />
        </div>

        <div class="fi-fo-field-content-col">
            <div v-if="schemas.above_content" class="fi-fo-field-content-slot">
                <Schema :schema="schemas.above_content" />
            </div>

            <div v-if="hasBeforeContent || hasAfterContent" class="fi-fo-field-content-ctn">
                <div v-if="hasBeforeContent" class="fi-fo-field-content-slot">
                    <Schema :schema="schemas.before_content" />
                </div>
                <div class="fi-fo-field-content"><slot /></div>
                <Schema :schema="schemas.after_content" />
            </div>
            <slot v-else />

            <Schema :schema="schemas.below_content" />

            <template v-if="error">
                <Schema :schema="schemas.above_error_message" />
                <p :id="`${p.id}-error`" data-validation-error="" class="fi-fo-field-wrp-error-message">
                    {{ error }}
                </p>
                <Schema :schema="schemas.below_error_message" />
            </template>
        </div>

        <span v-if="isFilled(p.requiredDescription)" :id="`${p.id}-required`" class="fi-sr-only">
            {{ p.requiredDescription }}
        </span>
    </div>
</template>
