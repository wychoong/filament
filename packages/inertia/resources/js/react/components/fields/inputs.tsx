import { Switch } from '@ui-sdk/react/switch'
import { useEffect, useRef } from 'react'
import type { Text } from '../../../core/types.ts'
import type { FilamentComponentProps } from '../../registry.tsx'
import { useFieldError, useFieldState, usePage } from '../../context.tsx'
import { classNames, plainText } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
} from './field-wrapper.tsx'

function useLiveUpdates(node: FilamentComponentProps['node']) {
    const { refreshSchema } = usePage()
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(
        () => () => {
            if (timeout.current) {
                clearTimeout(timeout.current)
            }
        },
        [],
    )

    return {
        onChange: () => {
            if (
                !node.props.isLive ||
                node.props.isLiveOnBlur ||
                !node.statePath
            ) {
                return
            }

            if (timeout.current) {
                clearTimeout(timeout.current)
            }

            const debounce =
                Number.parseInt(String(node.props.liveDebounce ?? 0), 10) || 0
            timeout.current = setTimeout(
                () => refreshSchema(node.statePath as string),
                debounce,
            )
        },
        onBlur: () => {
            if (
                node.props.isLive &&
                node.props.isLiveOnBlur &&
                node.statePath
            ) {
                refreshSchema(node.statePath)
            }
        },
    }
}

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
    const hasInlinePrefix =
        props.isPrefixInline && (props.prefixIcon || props.prefixLabel)
    const hasInlineSuffix =
        props.isSuffixInline && (props.suffixIcon || props.suffixLabel)
    const datalistOptions: string[] =
        !props.isDisabled && !props.isReadOnly
            ? (props.datalistOptions ?? [])
            : []

    return (
        <FieldWrapper node={node}>
            <InputWrapper node={node} className="fi-fo-text-input">
                <input
                    {...accessibilityAttributes}
                    id={props.id}
                    type={props.type ?? 'text'}
                    className={classNames('fi-input', {
                        'fi-input-has-inline-prefix': Boolean(hasInlinePrefix),
                        'fi-input-has-inline-suffix': Boolean(hasInlineSuffix),
                    })}
                    value={toInputValue(value)}
                    onChange={(event) => {
                        setValue(event.target.value)
                        live.onChange()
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
                        live.onChange()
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
                live.onChange()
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
                live.onChange()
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

type SelectOption = {
    value: string
    label: Text
    group: string | null
    isDisabled: boolean
}

/**
 * The native select. The searchable, multiple select uses the UI SDK in a later milestone.
 */
export function Select({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<
        string | number | Array<string | number> | null
    >(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const options: SelectOption[] = props.options ?? []
    const groups = new Map<string | null, SelectOption[]>()

    for (const option of options) {
        groups.set(option.group, [...(groups.get(option.group) ?? []), option])
    }

    const renderOptions = (groupOptions: SelectOption[]) =>
        groupOptions.map((option) => (
            <option
                key={option.value}
                value={option.value}
                disabled={option.isDisabled}
            >
                {plainText(option.label)}
            </option>
        ))

    return (
        <FieldWrapper node={node} className="fi-fo-select-wrp">
            <InputWrapper
                node={node}
                className="fi-fo-select fi-fo-select-native"
            >
                <select
                    {...accessibilityAttributes}
                    id={props.id}
                    className="fi-select-input"
                    multiple={props.isMultiple}
                    value={
                        props.isMultiple
                            ? (Array.isArray(value) ? value : []).map(String)
                            : value === null || value === undefined
                              ? ''
                              : String(value)
                    }
                    onChange={(event) => {
                        if (props.isMultiple) {
                            setValue(
                                Array.from(
                                    event.target.selectedOptions,
                                    (option) => option.value,
                                ),
                            )
                        } else {
                            setValue(
                                event.target.value === ''
                                    ? null
                                    : event.target.value,
                            )
                        }

                        live.onChange()
                        live.onBlur()
                    }}
                    autoFocus={props.isAutofocused}
                    disabled={props.isDisabled}
                    required={props.isRequired && !props.isDisabled}
                >
                    {!props.isMultiple && (
                        <option value="" disabled={!props.canSelectPlaceholder}>
                            {props.placeholder ?? ''}
                        </option>
                    )}

                    {[...groups.entries()].map(([group, groupOptions]) =>
                        group === null ? (
                            renderOptions(groupOptions)
                        ) : (
                            <optgroup key={group} label={group}>
                                {renderOptions(groupOptions)}
                            </optgroup>
                        ),
                    )}
                </select>
            </InputWrapper>
        </FieldWrapper>
    )
}

export function DateTimePicker({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<string | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)

    return (
        <FieldWrapper node={node}>
            <InputWrapper node={node} className="fi-fo-date-time-picker">
                <input
                    {...accessibilityAttributes}
                    id={props.id}
                    type={props.type}
                    className="fi-input"
                    value={toInputValue(value)}
                    onChange={(event) => {
                        setValue(
                            event.target.value === ''
                                ? null
                                : event.target.value,
                        )
                        live.onChange()
                    }}
                    onBlur={live.onBlur}
                    autoFocus={props.isAutofocused}
                    disabled={props.isDisabled}
                    max={props.maxDate ?? undefined}
                    min={props.minDate ?? undefined}
                    placeholder={
                        props.placeholder
                            ? plainText(props.placeholder)
                            : undefined
                    }
                    readOnly={props.isReadOnly}
                    required={props.isRequired && !props.isDisabled}
                    step={props.step ?? undefined}
                />
            </InputWrapper>
        </FieldWrapper>
    )
}

export const fieldComponents = {
    'forms.checkbox': Checkbox,
    'forms.date-time-picker': DateTimePicker,
    'forms.select': Select,
    'forms.text-input': TextInput,
    'forms.textarea': Textarea,
    'forms.toggle': Toggle,
}
