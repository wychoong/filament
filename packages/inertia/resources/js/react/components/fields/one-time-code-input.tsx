import { OTPInput, OTPInputSlot } from '@ui-sdk/react/otp-input'
import { useRef } from 'react'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { isFilled, parseStyle, plainText } from '../../utilities.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

/**
 * A one-time code input, with the markup of `OneTimeCodeInput::toEmbeddedHtml()`: a `fi-one-time-code-input-ctn`
 * group of `fi-one-time-code-input-digit` boxes (UI SDK's root and slots). UI SDK's OTP input supplies the behaviour: one native input
 * (`autocomplete="one-time-code"`, numeric keyboard) holding the code, which handles typing, deleting, the arrow
 * keys, paste and autofill, with the digits drawn as its slots. The state is the code, or `null` when empty, as
 * the Alpine component commits it; `submitOnCompletion()` submits the surrounding form once every digit is filled.
 */
export function OneTimeCodeInput({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | number | null>(
        node.statePath,
    )
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const containerRef = useRef<HTMLDivElement>(null)
    const lastSubmitted = useRef<string | null>(null)
    const length = Number(props.length ?? 6)
    const isDisabled = Boolean(props.isDisabled)
    const isReadOnly = Boolean(props.isReadOnly)
    const value = String(state ?? '')
        .replace(/\D/g, '')
        .slice(0, length)

    const submitIfComplete = (code: string) => {
        if (!props.shouldSubmitOnCompletion || code.length < length) {
            lastSubmitted.current = null

            return
        }

        if (code === lastSubmitted.current) {
            return
        }

        lastSubmitted.current = code

        // After the store has the code, as the Alpine component waits for Livewire's state.
        setTimeout(() => {
            const form = containerRef.current?.closest('form')

            if (!form || (!form.noValidate && !form.reportValidity())) {
                return
            }

            form.requestSubmit()
        })
    }

    return (
        <FieldWrapper node={node}>
            <div ref={containerRef}>
                <OTPInput
                    {...accessibilityAttributes}
                    id={props.id}
                    aria-label={
                        isFilled(props.label)
                            ? plainText(props.label)
                            : undefined
                    }
                    maxLength={length}
                    pattern="digits"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus={props.isAutofocused}
                    disabled={isDisabled}
                    readOnly={isReadOnly}
                    required={props.isRequired && !isDisabled && !isReadOnly}
                    value={value}
                    onValueChange={(code: string) => {
                        setState(code === '' ? null : code)
                        live.onChange(state)

                        if (code.length < length) {
                            lastSubmitted.current = null
                        }
                    }}
                    onValueCommit={submitIfComplete}
                    onBlur={live.onBlur}
                    dir="ltr"
                    role="group"
                    className={
                        props.containerAttributes?.class ??
                        'fi-one-time-code-input-ctn'
                    }
                    style={parseStyle(props.containerAttributes?.style)}
                >
                    {Array.from({ length }, (_, index) => (
                        <OTPInputSlot
                            key={index}
                            index={index}
                            className="fi-one-time-code-input-digit"
                        />
                    ))}
                </OTPInput>
            </div>
        </FieldWrapper>
    )
}
