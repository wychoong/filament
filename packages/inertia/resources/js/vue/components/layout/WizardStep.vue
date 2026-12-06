<script setup lang="ts">
import { inject } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import ChildSchema from '../ChildSchema.vue'
import { WIZARD_STEP } from './wizard-context.ts'

/**
 * A wizard step's panel, `Step::toEmbeddedHtml()`, active when it is the wizard's current step.
 */
defineProps<{ node: ComponentNode }>()

const currentStepKey = inject(WIZARD_STEP, null)
</script>

<template>
    <div
        :id="node.props.id ?? undefined"
        role="group"
        :aria-labelledby="node.props.id ? `${node.props.id}-tab` : undefined"
        :class="[
            'fi-sc-wizard-step',
            { 'fi-active': currentStepKey === node.props.stepKey },
        ]"
    >
        <ChildSchema :node="node" />
    </div>
</template>
