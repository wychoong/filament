import { tableSelectComponents } from './table-select.tsx'
import { Switch } from '@ui-sdk/react/switch'
import { useEffect, useRef, useState } from 'react'
import { applyMask } from '../../../core/mask.ts'
import type { FilamentComponentProps } from '../../registry.tsx'
import { useFieldError, useFieldState } from '../../context.tsx'
import { useLiveUpdates } from './live.ts'
import { classNames, plainText } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { CheckboxList, Hidden, Radio, ToggleButtons } from './choice.tsx'
import { ColorPicker } from './color-picker.tsx'
import { DateTimePicker } from './date-time-picker.tsx'
import { fileUploadComponents } from './file-upload.tsx'
import { itemsFieldComponents } from './items.tsx'
import { KeyValue } from './key-value.tsx'
import { OneTimeCodeInput } from './one-time-code-input.tsx'
import { Select } from './select.tsx'
import { Slider } from './slider.tsx'
import { TagsInput } from './tags-input.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
    useInlineAffixes,
} from './field-wrapper.tsx'

export { useLiveUpdates } from './live.ts'

function toInputValue(value: unknown): string {
    if (value === null || value === undefined) {
        return ''
    }

    return String(value)
}

export function TextInput({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<string | number | null>(
        node.statePath,
    )
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const { hasInlinePrefix, hasInlineSuffix } = useInlineAffixes(node)
    const [isPasswordRevealed, setIsPasswordRevealed] = useState(false)
    const isPasswordRevealable = Boolean(props.isPasswordRevealable)
    const mask = props.mask as string | { code: string } | null | undefined
    const datalistOptions: string[] =
        !props.isDisabled && !props.isReadOnly
            ? (props.datalistOptions ?? [])
            : []

    const type = isPasswordRevealable
        ? isPasswordRevealed
            ? 'text'
            : 'password'
        : mask
          ? 'text'
          : (props.type ?? 'text')

    return (
        <FieldWrapper node={node}>
            <InputWrapper
                node={node}
                className="fi-fo-text-input"
                clientActions={
                    isPasswordRevealable
                        ? {
                              showPassword: () => setIsPasswordRevealed(true),
                              hidePassword: () => setIsPasswordRevealed(false),
                              isHidden: (clientAction) =>
                                  (clientAction === 'showPassword' &&
                                      isPasswordRevealed) ||
                                  (clientAction === 'hidePassword' &&
                                      !isPasswordRevealed),
                          }
                        : undefined
                }
            >
                <input
                    {...accessibilityAttributes}
                    id={props.id}
                    type={type}
                    className={classNames('fi-input', {
                        'fi-input-has-inline-prefix': hasInlinePrefix,
                        'fi-input-has-inline-suffix': hasInlineSuffix,
                        'fi-revealable': isPasswordRevealable,
                    })}
                    value={toInputValue(value)}
                    onChange={(event) => {
                        setValue(
                            mask
                                ? applyMask(mask, event.target.value)
                                : event.target.value,
                        )
                        live.onChange(value)
                    }}
                    onBlur={live.onBlur}
                    autoCapitalize={props.autocapitalize ?? undefined}
                    autoComplete={
                        props.autocomplete === false
                            ? 'off'
                            : (props.autocomplete ?? undefined)
                    }
                    autoFocus={props.isAutofocused}
                    disabled={props.isDisabled}
                    inputMode={props.inputMode ?? undefined}
                    list={
                        datalistOptions.length ? `${props.id}-list` : undefined
                    }
                    max={props.maxValue ?? undefined}
                    maxLength={props.maxLength ?? undefined}
                    min={props.minValue ?? undefined}
                    minLength={props.minLength ?? undefined}
                    placeholder={
                        props.placeholder
                            ? plainText(props.placeholder)
                            : undefined
                    }
                    readOnly={props.isReadOnly}
                    required={
                        props.isRequired &&
                        !props.isDisabled &&
                        !props.isReadOnly
                    }
                    step={props.step ?? undefined}
                />
            </InputWrapper>

            {datalistOptions.length > 0 && (
                <datalist id={`${props.id}-list`}>
                    {datalistOptions.map((option) => (
                        <option key={option} value={option} />
                    ))}
                </datalist>
            )}
        </FieldWrapper>
    )
}

export function Textarea({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<string | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const textarea = useRef<HTMLTextAreaElement>(null)

    useEffect(() => {
        if (!props.shouldAutosize || !textarea.current) {
            return
        }

        textarea.current.style.height = 'auto'
        textarea.current.style.height = `${textarea.current.scrollHeight}px`
    }, [value, props.shouldAutosize])

    return (
        <FieldWrapper node={node} className="fi-fo-textarea-wrp">
            <InputWrapper node={node} className="fi-fo-textarea">
                <textarea
                    {...accessibilityAttributes}
                    ref={textarea}
                    id={props.id}
                    className={classNames({
                        'fi-autosizable': props.shouldAutosize,
                    })}
                    value={toInputValue(value)}
                    onChange={(event) => {
                        setValue(event.target.value)
                        live.onChange(value)
                    }}
                    onBlur={live.onBlur}
                    autoFocus={props.isAutofocused}
                    cols={props.cols ?? undefined}
                    disabled={props.isDisabled}
                    maxLength={props.maxLength ?? undefined}
                    minLength={props.minLength ?? undefined}
                    placeholder={
                        props.placeholder
                            ? plainText(props.placeholder)
                            : undefined
                    }
                    readOnly={props.isReadOnly}
                    required={props.isRequired && !props.isDisabled}
                    rows={props.rows ?? undefined}
                />
            </InputWrapper>
        </FieldWrapper>
    )
}

export function Checkbox({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<boolean | null>(node.statePath)
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)

    const input = (
        <input
            {...accessibilityAttributes}
            type="checkbox"
            id={props.id}
            className={classNames(
                'fi-checkbox-input',
                error ? 'fi-invalid' : 'fi-valid',
            )}
            checked={Boolean(value)}
            onChange={(event) => {
                setValue(event.target.checked)
                live.onChange(value)
                live.onBlur()
            }}
            autoFocus={props.isAutofocused}
            disabled={props.isDisabled}
            required={props.isRequired && !props.isDisabled}
        />
    )

    if (props.isInline) {
        return (
            <FieldWrapper node={node} labelPrefix={input}>
                {null}
            </FieldWrapper>
        )
    }

    return <FieldWrapper node={node}>{input}</FieldWrapper>
}

export function Toggle({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<boolean | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const isOn = Boolean(value)

    // The UI SDK switch gives the button its `switch` role, keyboard handling and a hidden native
    // input; Filament's classes and inner markup keep its look.
    const button = (
        <Switch
            {...accessibilityAttributes}
            id={props.id}
            checked={isOn}
            disabled={props.isDisabled}
            autoFocus={props.isAutofocused}
            className={classNames(
                'fi-toggle',
                'fi-fo-toggle',
                isOn ? props.onClass : props.offClass,
            )}
            onCheckedChange={(checked: boolean) => {
                setValue(checked)
                live.onChange(value)
                live.onBlur()
            }}
        >
            <div>
                <div aria-hidden="true">
                    <Icon icon={props.offIcon} size="xs" />
                </div>
                <div aria-hidden="true">
                    <Icon icon={props.onIcon} size="xs" />
                </div>
            </div>
        </Switch>
    )

    if (props.isInline) {
        return (
            <FieldWrapper
                node={node}
                className="fi-fo-toggle-wrp"
                labelPrefix={button}
            >
                {null}
            </FieldWrapper>
        )
    }

    return (
        <FieldWrapper node={node} className="fi-fo-toggle-wrp">
            {button}
        </FieldWrapper>
    )
}

export const fieldComponents = {
    ...fileUploadComponents,
    ...tableSelectComponents,
    ...itemsFieldComponents,
    'filament-forms::components.checkbox-list': CheckboxList,
    'filament-forms::components.color-picker': ColorPicker,
    'filament-forms::components.date-time-picker': DateTimePicker,
    'filament-forms::components.hidden': Hidden,
    'filament-forms::components.key-value': KeyValue,
    'filament-forms::components.one-time-code-input': OneTimeCodeInput,
    'filament-forms::components.radio': Radio,
    'filament-forms::components.select': Select,
    'filament-forms::components.slider': Slider,
    'filament-forms::components.tags-input': TagsInput,
    'filament-forms::components.toggle-buttons.grouped': ToggleButtons,
    'filament-forms::components.toggle-buttons.index': ToggleButtons,
    'filament-forms::components.checkbox': Checkbox,
    'filament-forms::components.text-input': TextInput,
    'filament-forms::components.textarea': Textarea,
    'filament-forms::components.toggle': Toggle,
}
