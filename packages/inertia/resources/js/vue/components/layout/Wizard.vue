<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import { evaluate } from '../../../core/expressions.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import {
    initialWizardStep,
    isWizardStepAccessible,
    nextWizardStep,
    persistWizardStep,
} from '../../../core/wizard.ts'
import { useModalLevel, usePage } from '../../context.ts'
import Action from '../actions/Action.vue'
import BareSchemaComponent from '../BareSchemaComponent.vue'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import { WIZARD_STEP } from './wizard-context.ts'

/**
 * A wizard, with the markup of `Wizard::toEmbeddedHtml()`: the header of steps (completed, active, upcoming), every
 * step's panel (only the active one shown, by the theme's CSS), and the previous / next / submit footer. Going to the
 * next step calls the wizard's exposed `nextStep()` through the page's component endpoint, which validates the
 * current step and answers with the `next-wizard-step` event naming the next step (`core/wizard.ts`). Going back,
 * and to a completed step from the header, needs no request.
 */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()
const nestingIndex = useModalLevel()
const p = computed(() => props.node.props)
const allSteps = computed(() => props.node.schemas?.default?.components ?? [])
const steps = computed(() => {
    void page.version

    return allSteps.value.filter((step) =>
        evaluate(step.visibility, page.store.getState()),
    )
})
const stepKeys = computed(() =>
    steps.value.map((step) => step.props.stepKey as string),
)
const element = ref<HTMLDivElement | null>(null)
const isRequesting = ref(false)
const currentStepKey = ref<string | null>(
    initialWizardStep(
        steps.value.map(
            (step) => step.props as { stepKey: string; id?: string },
        ),
        p.value,
        window.location.href,
    ),
)

provide(WIZARD_STEP, currentStepKey)

const currentIndex = computed(() =>
    Math.max(
        currentStepKey.value ? stepKeys.value.indexOf(currentStepKey.value) : 0,
        0,
    ),
)
const isFirstStep = computed(() => currentIndex.value <= 0)
const isLastStep = computed(
    () => currentIndex.value >= stepKeys.value.length - 1,
)

function goToStep(stepKey: string): void {
    currentStepKey.value = stepKey
    persistWizardStep(p.value, stepKey)
    element.value?.scrollIntoView?.({ block: 'start' })
}

const isStepAccessible = (stepKey: string) =>
    isWizardStepAccessible(
        stepKeys.value,
        stepKey,
        currentIndex.value,
        Boolean(p.value.isSkippable),
    )

async function requestNextStep(): Promise<void> {
    if (isLastStep.value || isRequesting.value || !props.node.key) {
        return
    }

    isRequesting.value = true

    try {
        const response = await page.callComponentMethod(
            props.node.key,
            'nextStep',
            {
                currentStepIndex: currentIndex.value,
                currentStepKey: stepKeys.value[currentIndex.value],
            },
            nestingIndex,
        )
        const nextStepKey = nextWizardStep(response, stepKeys.value)

        if (nextStepKey) {
            goToStep(nextStepKey)
        }
    } finally {
        isRequesting.value = false
    }
}
</script>

<template>
    <div
        ref="element"
        :id="p.id ?? undefined"
        :class="[
            'fi-sc-wizard',
            {
                'fi-contained': p.isContained,
                'fi-sc-wizard-header-hidden': p.isHeaderHidden,
            },
        ]"
    >
        <ol
            v-if="!p.isHeaderHidden"
            :aria-label="isFilled(p.label) ? plainText(p.label) : undefined"
            role="list"
            class="fi-sc-wizard-header"
        >
            <li
                v-for="(step, index) in steps"
                :key="step.props.stepKey"
                :class="[
                    'fi-sc-wizard-header-step',
                    {
                        'fi-active': currentIndex === index,
                        'fi-completed': currentIndex > index,
                    },
                ]"
            >
                <button
                    type="button"
                    :id="step.props.id ? `${step.props.id}-tab` : undefined"
                    :aria-controls="step.props.id ?? undefined"
                    :aria-current="currentIndex === index ? 'step' : undefined"
                    :disabled="
                        !isStepAccessible(step.props.stepKey) ||
                        Boolean(p.previousAction?.isDisabled)
                    "
                    class="fi-sc-wizard-header-step-btn"
                    @click="goToStep(step.props.stepKey)"
                >
                    <div class="fi-sc-wizard-header-step-icon-ctn">
                        <Icon
                            v-if="currentIndex > index"
                            :icon="step.props.completedIcon ?? p.completedIcon"
                            size="lg"
                        />
                        <Icon
                            v-else-if="step.props.icon"
                            :icon="step.props.icon"
                            size="lg"
                        />
                        <span
                            v-else
                            aria-hidden="true"
                            class="fi-sc-wizard-header-step-number"
                        >
                            {{ String(index + 1).padStart(2, '0') }}
                        </span>
                    </div>

                    <div class="fi-sc-wizard-header-step-text">
                        <TextContent
                            :class="[
                                'fi-sc-wizard-header-step-label',
                                { 'fi-sr-only': step.props.isLabelHidden },
                            ]"
                            :text="step.props.label"
                        />
                        <TextContent
                            v-if="isFilled(step.props.description)"
                            class="fi-sc-wizard-header-step-description"
                            :text="step.props.description"
                        />
                        <span class="fi-sr-only">
                            {{
                                currentIndex > index
                                    ? p.completedStatusLabel
                                    : currentIndex === index
                                      ? ''
                                      : p.upcomingStatusLabel
                            }}
                        </span>
                    </div>
                </button>

                <svg
                    v-if="index < steps.length - 1"
                    fill="none"
                    preserveAspectRatio="none"
                    viewBox="0 0 22 80"
                    aria-hidden="true"
                    class="fi-sc-wizard-header-step-separator"
                >
                    <path
                        d="M0 -2L20 40L0 82"
                        stroke-linejoin="round"
                        stroke="currentcolor"
                        vector-effect="non-scaling-stroke"
                    />
                </svg>
            </li>
        </ol>

        <BareSchemaComponent
            v-for="(step, index) in allSteps"
            :key="step.key ?? `step-${index}`"
            :node="step"
        />

        <div class="fi-sc-wizard-footer">
            <div v-if="!isFirstStep && p.previousAction">
                <Action
                    :node="p.previousAction"
                    :click-handler="() => goToStep(stepKeys[currentIndex - 1])"
                />
            </div>

            <template v-if="isFirstStep">
                <div v-if="!isFilled(p.cancelAction)" />
                <div
                    v-else-if="typeof p.cancelAction === 'object'"
                    v-html="p.cancelAction.html"
                />
                <div v-else>{{ p.cancelAction }}</div>
            </template>

            <div
                v-if="p.nextAction"
                :class="{ 'fi-hidden': isLastStep }"
                :aria-disabled="isRequesting ? 'true' : undefined"
            >
                <Action
                    :node="p.nextAction"
                    :click-handler="() => void requestNextStep()"
                />
            </div>

            <div :class="{ 'fi-hidden': !isLastStep }">
                <div v-if="!isFilled(p.submitAction)" />
                <div
                    v-else-if="typeof p.submitAction === 'object'"
                    v-html="p.submitAction.html"
                />
                <div v-else>{{ p.submitAction }}</div>
            </div>
        </div>
    </div>
</template>
