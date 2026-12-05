import { useEffect, useRef, useState } from 'react'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames } from '../../utilities.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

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

/**
 * A slider, drawn by noUiSlider as the Blade slider is, so Filament's slider styles (`.noUi-*` inside `fi-fo-slider`)
 * and every noUiSlider option the PHP API exposes (ranges, pips, tooltips, behaviours, non-linear steps) apply as they
 * are. noUiSlider is loaded on demand, in its own chunk of the bundle.
 */
export function Slider({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<unknown>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const element = useRef<HTMLDivElement>(null)
    const slider = useRef<any>(null)
    const latestState = useRef(state)
    const [isLoading, setIsLoading] = useState(true)

    latestState.current = state

    const configuration = JSON.stringify([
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

    useEffect(() => {
        let isCancelled = false

        import('nouislider').then(({ default: noUiSlider }) => {
            if (isCancelled || !element.current) {
                return
            }

            const decimalPlaces: number | null = props.decimalPlaces ?? null
            const start = latestState.current ?? props.minValue ?? 0

            slider.current = noUiSlider.create(element.current, {
                behaviour: props.behavior,
                direction: props.isRtl ? 'rtl' : 'ltr',
                connect: props.fillTrack ?? undefined,
                format: {
                    from: (value: string) => +value,
                    to: (value: number) =>
                        decimalPlaces !== null
                            ? +value.toFixed(decimalPlaces)
                            : value,
                },
                limit: props.maxDifference ?? undefined,
                margin: props.minDifference ?? undefined,
                orientation: props.isVertical ? 'vertical' : 'horizontal',
                padding: props.rangePadding ?? undefined,
                pips: props.pipsMode
                    ? ({
                          density: props.pipsDensity ?? 10,
                          filter: evaluateCode(props.pipsFilter),
                          format: evaluateCode(props.pipsFormatter),
                          mode: props.pipsMode,
                          stepped: props.arePipsStepped,
                          values: props.pipsValues,
                      } as any)
                    : undefined,
                range: {
                    min: props.minValue,
                    ...(props.nonLinearPoints ?? {}),
                    max: props.maxValue,
                },
                start: start as any,
                step: props.step ?? undefined,
                tooltips: evaluateCode(props.tooltips) as any,
            } as any)

            for (const handle of element.current.querySelectorAll(
                '.noUi-handle',
            )) {
                handle.setAttribute('aria-labelledby', `${props.id}-label`)

                for (const [name, value] of Object.entries(
                    accessibilityAttributes,
                )) {
                    if (value) {
                        handle.setAttribute(name, value)
                    }
                }
            }

            if (props.isDisabled) {
                slider.current.disable()
            }

            slider.current.on('change', (values: unknown[]) => {
                const previous = latestState.current
                const next = values.length > 1 ? values : values[0]

                setState(next)
                live.onChange(previous)
                live.onBlur()
            })

            setIsLoading(false)
        })

        return () => {
            isCancelled = true
            slider.current?.destroy()
            slider.current = null
        }
    }, [configuration])

    // State changed elsewhere (a hook, a reset) moves the handles.
    useEffect(() => {
        if (!slider.current || state === null || state === undefined) {
            return
        }

        const current = slider.current.get()

        if (JSON.stringify(current) !== JSON.stringify(state)) {
            slider.current.set(state)
        }
    }, [state])

    return (
        <FieldWrapper node={node} className="fi-fo-slider-wrp" labelTag="div">
            <div
                aria-busy={isLoading ? 'true' : undefined}
                className={classNames('fi-async-component', {
                    'fi-async-component-loading': isLoading,
                })}
            >
                <div
                    ref={element}
                    id={props.id}
                    role="group"
                    aria-labelledby={`${props.id}-label`}
                    className={classNames(
                        'fi-fo-slider',
                        'fi-async-component-content',
                        {
                            'fi-fo-slider-has-pips': Boolean(props.pipsMode),
                            'fi-fo-slider-has-tooltips': props.hasTooltips,
                            'fi-fo-slider-vertical': props.isVertical,
                        },
                    )}
                />
            </div>
        </FieldWrapper>
    )
}
