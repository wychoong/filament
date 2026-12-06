// The slider without a framework: noUiSlider (loaded on demand, in its own chunk), configured from the field's props
// as the Blade slider's Alpine component configures it, with the field's accessibility attributes on its handles.
// The React and Vue components give it the element and the state.

type Code = { code: string }

/**
 * JavaScript the developer gave in PHP as `RawJs` (formatters, the pips filter), sent as `{code}`, evaluated as the
 * expression Blade inlines into the Alpine component's configuration.
 */
export function evaluateCode(value: unknown): unknown {
    if (value && typeof value === 'object' && 'code' in (value as Code)) {
        // The code is authored by the application developer in PHP, never by end users.
        // eslint-disable-next-line no-new-func
        return new Function(`return (${(value as Code).code})`)()
    }

    if (Array.isArray(value)) {
        return value.map(evaluateCode)
    }

    return value
}

/** The props that configure noUiSlider: when they change, the slider is created again. */
export function sliderConfigurationKey(props: Record<string, any>): string {
    return JSON.stringify([
        props.arePipsStepped,
        props.behavior,
        props.decimalPlaces,
        props.fillTrack,
        props.isDisabled,
        props.isRtl,
        props.isVertical,
        props.maxDifference,
        props.minDifference,
        props.maxValue,
        props.minValue,
        props.nonLinearPoints,
        props.pipsDensity,
        props.pipsFilter,
        props.pipsFormatter,
        props.pipsMode,
        props.pipsValues,
        props.rangePadding,
        props.step,
        props.tooltips,
    ])
}

/** noUiSlider's options for the field's props, starting at `start`. */
export function sliderOptions(
    props: Record<string, any>,
    start: unknown,
): Record<string, unknown> {
    const decimalPlaces: number | null = props.decimalPlaces ?? null

    return {
        behaviour: props.behavior,
        direction: props.isRtl ? 'rtl' : 'ltr',
        connect: props.fillTrack ?? undefined,
        format: {
            from: (value: string) => +value,
            to: (value: number) =>
                decimalPlaces !== null ? +value.toFixed(decimalPlaces) : value,
        },
        limit: props.maxDifference ?? undefined,
        margin: props.minDifference ?? undefined,
        orientation: props.isVertical ? 'vertical' : 'horizontal',
        padding: props.rangePadding ?? undefined,
        pips: props.pipsMode
            ? {
                  density: props.pipsDensity ?? 10,
                  filter: evaluateCode(props.pipsFilter),
                  format: evaluateCode(props.pipsFormatter),
                  mode: props.pipsMode,
                  stepped: props.arePipsStepped,
                  values: props.pipsValues,
              }
            : undefined,
        range: {
            min: props.minValue,
            ...(props.nonLinearPoints ?? {}),
            max: props.maxValue,
        },
        start: start ?? props.minValue ?? 0,
        step: props.step ?? undefined,
        tooltips: evaluateCode(props.tooltips),
    }
}

export type MountedSlider = {
    /** Moves the handles to state changed elsewhere (a hook, a reset), unless they are there already. */
    set: (state: unknown) => void
    destroy: () => void
}

/**
 * Creates the slider in `element` once noUiSlider has loaded. `onChange(next)` receives a number, or a list for
 * several handles, when a handle is let go. Resolves with `null` when `isCancelled()` says the component went away
 * meanwhile.
 */
export async function mountSlider(
    element: HTMLElement,
    props: Record<string, any>,
    {
        start,
        accessibilityAttributes,
        onChange,
        isCancelled,
    }: {
        start: unknown
        accessibilityAttributes: Record<string, string | undefined>
        onChange: (next: unknown) => void
        isCancelled: () => boolean
    },
): Promise<MountedSlider | null> {
    const { default: noUiSlider } = await import('nouislider')

    if (isCancelled() || !element.isConnected) {
        return null
    }

    const slider: any = noUiSlider.create(
        element,
        sliderOptions(props, start) as any,
    )

    for (const handle of element.querySelectorAll('.noUi-handle')) {
        handle.setAttribute('aria-labelledby', `${props.id}-label`)

        for (const [name, value] of Object.entries(accessibilityAttributes)) {
            if (value) {
                handle.setAttribute(name, value)
            }
        }
    }

    if (props.isDisabled) {
        slider.disable()
    }

    slider.on('change', (values: unknown[]) =>
        onChange(values.length > 1 ? values : values[0]),
    )

    return {
        set: (state) => {
            if (state === null || state === undefined) {
                return
            }

            if (JSON.stringify(slider.get()) !== JSON.stringify(state)) {
                slider.set(state)
            }
        },
        destroy: () => slider.destroy(),
    }
}
