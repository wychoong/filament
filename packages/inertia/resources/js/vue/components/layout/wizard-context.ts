import type { InjectionKey, Ref } from 'vue'

/** The key of the wizard's current step, read by its steps. */
export const WIZARD_STEP: InjectionKey<Readonly<Ref<string | null>>> = Symbol(
    'filament-wizard-step',
)
