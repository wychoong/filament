// The wizard without a framework: the step it starts on (the query string, `startStep()`, the first), persisting the
// current step in the query string, which steps the header lets you go to, and the next step named by the
// `next-wizard-step` event the wizard's `nextStep()` answers with.
import type { ComponentMethodResponse } from './http.ts'

export type WizardStepProps = { stepKey: string; id?: string | null }

export type WizardProps = {
    isStepPersistedInQueryString?: boolean
    stepQueryStringKey?: string | null
    startStep?: number | null
    isSkippable?: boolean
}

/** The step a wizard starts on: the one named in the query string (by key or id), else `startStep()`, else the first. */
export function initialWizardStep(
    steps: WizardStepProps[],
    props: WizardProps,
    href: string,
): string | null {
    const fromUrl =
        props.isStepPersistedInQueryString && props.stepQueryStringKey
            ? new URL(href).searchParams.get(props.stepQueryStringKey)
            : null
    const fromUrlStep = fromUrl
        ? steps.find((step) => step.stepKey === fromUrl || step.id === fromUrl)
        : undefined

    return (
        fromUrlStep?.stepKey ??
        steps[Math.max((props.startStep ?? 1) - 1, 0)]?.stepKey ??
        steps[0]?.stepKey ??
        null
    )
}

/** Writes the current step into the query string when the wizard persists it, without a visit. */
export function persistWizardStep(props: WizardProps, stepKey: string): void {
    if (!props.isStepPersistedInQueryString || !props.stepQueryStringKey) {
        return
    }

    const url = new URL(window.location.href)
    url.searchParams.set(props.stepQueryStringKey, stepKey)
    window.history.replaceState(window.history.state, '', url)
}

/** Whether the header lets you go to a step: any step when skippable, otherwise the current and completed ones. */
export function isWizardStepAccessible(
    stepKeys: string[],
    stepKey: string,
    currentIndex: number,
    isSkippable: boolean,
): boolean {
    return isSkippable || stepKeys.indexOf(stepKey) <= currentIndex
}

/** The step named by the `next-wizard-step` event of `nextStep()`'s answer, if it is one of the visible steps. */
export function nextWizardStep(
    response: ComponentMethodResponse,
    stepKeys: string[],
): string | null {
    const event = response.events?.find(
        (candidate) => candidate.name === 'next-wizard-step',
    )
    const nextStepKey = event?.parameters?.step

    return typeof nextStepKey === 'string' && stepKeys.includes(nextStepKey)
        ? nextStepKey
        : null
}
