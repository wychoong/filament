<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import ChildSchema from '../ChildSchema.vue'
import TextContent from '../TextContent.vue'

/** `Fieldset` (and `MorphToSelect`, which renders with its view), with the markup of its Blade view. */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <fieldset
        :id="node.props.id ?? undefined"
        :class="[
            'fi-sc-fieldset',
            'fi-fieldset',
            {
                'fi-fieldset-label-hidden': node.props.isLabelHidden,
                'fi-fieldset-not-contained': !node.props.isContained,
            },
        ]"
    >
        <legend v-if="isFilled(node.props.label)">
            <TextContent :text="node.props.label" />
            <template v-if="node.props.isMarkedAsRequired">
                <sup aria-hidden="true" class="fi-fieldset-label-required-mark"
                    >*</sup
                >
                <span class="fi-sr-only">
                    {{ node.props.requiredMarkLabel }}</span
                >
            </template>
        </legend>
        <ChildSchema :node="node" />
    </fieldset>
</template>
