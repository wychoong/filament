import { Popover, PopoverContent } from '@ui-sdk/react/popover'
import { createElement, useEffect, useRef, useState } from 'react'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, isFilled, plainText } from '../../utilities.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
    useInlineAffixes,
} from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

const PICKER_TAGS: Record<string, string> = {
    hsl: 'hsl-string-color-picker',
    rgb: 'rgb-string-color-picker',
    rgba: 'rgba-string-color-picker',
    hex: 'hex-color-picker',
}

let pickersLoaded: Promise<unknown> | null = null

/** vanilla-colorful's pickers, the ones the Blade colour picker uses, loaded once in their own chunk. */
function loadPickers(): Promise<unknown> {
    pickersLoaded ??= import('./color-picker-elements.ts')

    return pickersLoaded
}

/**
 * A colour picker, with the markup of `ColorPicker::toEmbeddedHtml()`: a text input, the colour preview, and the panel
 * with the picker in the field's format (hex, `rgb()`, `rgba()`, `hsl()`). The panel is a UI SDK popover (top layer,
 * dismissed by Escape or a press outside); the picker inside it is vanilla-colorful's, as in Blade, so it keeps its
 * look without new CSS.
 */
export function ColorPicker({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const { hasInlinePrefix, hasInlineSuffix } = useInlineAffixes(node)
    const [isOpen, setIsOpen] = useState(false)
    const [isLoaded, setIsLoaded] = useState(false)
    const [inputElement, setInputElement] = useState<HTMLInputElement | null>(null)
    const picker = useRef<HTMLElement>(null)
    const latestState = useRef(state)
    const tag = PICKER_TAGS[props.format] ?? PICKER_TAGS.hex
    const isDisabled = Boolean(props.isDisabled)

    latestState.current = state

    useEffect(() => {
        if (!isOpen || isLoaded) {
            return
        }

        loadPickers().then(() => setIsLoaded(true))
    }, [isOpen])

    useEffect(() => {
        const element = picker.current

        if (!element) {
            return
        }

        const onColorChanged = (event: Event) => {
            const value = (event as CustomEvent<{ value: string }>).detail
                .value

            if (value === latestState.current) {
                return
            }

            const previous = latestState.current
            setState(value)
            live.onChange(previous)
        }

        element.addEventListener('color-changed', onColorChanged)

        return () =>
            element.removeEventListener('color-changed', onColorChanged)
    }, [isLoaded, isOpen])

    const close = () => {
        setIsOpen(false)
        live.onBlur()
    }

    return (
        <FieldWrapper node={node}>
            <InputWrapper node={node} className="fi-fo-color-picker">
                <Popover
                    open={isOpen}
                    onOpenChange={(open: boolean) => (open ? null : close())}
                >
                    <div className="fi-input-wrp-content">
                        <input
                            {...accessibilityAttributes}
                            ref={setInputElement}
                            id={props.id}
                            type="text"
                            role="combobox"
                            aria-controls={`${props.id}-panel`}
                            aria-expanded={isOpen ? 'true' : 'false'}
                            aria-haspopup="dialog"
                            autoComplete="off"
                            autoFocus={props.isAutofocused}
                            disabled={isDisabled}
                            required={props.isRequired}
                            placeholder={
                                isFilled(props.placeholder)
                                    ? plainText(props.placeholder)
                                    : undefined
                            }
                            className={classNames('fi-input', {
                                'fi-input-has-inline-prefix': hasInlinePrefix,
                                'fi-input-has-inline-suffix': hasInlineSuffix,
                            })}
                            value={state ?? ''}
                            onFocus={() => !isDisabled && setIsOpen(true)}
                            onClick={() => !isDisabled && setIsOpen(true)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault()
                                    isOpen ? close() : setIsOpen(true)
                                }
                            }}
                            onChange={(event) => {
                                setState(event.target.value || null)
                                live.onChange(state)
                            }}
                            onBlur={() => (isOpen ? null : live.onBlur())}
                        />

                        <div
                            aria-hidden="true"
                            className={classNames('fi-fo-color-picker-preview', {
                                'fi-empty': !state,
                            })}
                            style={state ? { backgroundColor: state } : undefined}
                            onClick={() =>
                                !isDisabled &&
                                (isOpen ? close() : setIsOpen(true))
                            }
                        />

                        <PopoverContent
                            id={`${props.id}-panel`}
                            role="dialog"
                            aria-label={props.panelLabel}
                            anchor={inputElement}
                            side="bottom"
                            align="start"
                            sideOffset={8}
                            initialFocus="none"
                        >
                            {isLoaded &&
                                createElement(tag, {
                                    ref: picker,
                                    color: state ?? '',
                                })}
                        </PopoverContent>
                    </div>
                </Popover>
            </InputWrapper>
        </FieldWrapper>
    )
}
