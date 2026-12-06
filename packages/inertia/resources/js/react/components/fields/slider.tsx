import { useEffect, useRef, useState } from 'react'
import {
    type MountedSlider,
    mountSlider,
    sliderConfigurationKey,
} from '../../../core/slider.ts'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames } from '../../utilities.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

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
    const slider = useRef<MountedSlider | null>(null)
    const latestState = useRef(state)
    const [isLoading, setIsLoading] = useState(true)

    latestState.current = state

    const configuration = sliderConfigurationKey(props)

    useEffect(() => {
        let isCancelled = false

        if (!element.current) {
            return
        }

        mountSlider(element.current, props, {
            start: latestState.current,
            accessibilityAttributes,
            isCancelled: () => isCancelled,
            onChange: (next) => {
                const previous = latestState.current

                setState(next)
                live.onChange(previous)
                live.onBlur()
            },
        }).then((mounted) => {
            if (!mounted) {
                return
            }

            slider.current = mounted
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
        slider.current?.set(state)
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
