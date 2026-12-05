import { lazy, Suspense } from 'react'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, plainText } from '../../utilities.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
    useInlineAffixes,
} from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

// Filament's own picker (calendar, month and year, time inputs) needs dayjs and its locales, so it is loaded on demand.
const CalendarDateTimePicker = lazy(
    () => import('./date-time-picker-calendar.tsx'),
)

/**
 * The date, time or date and time picker: the browser's own input with `native()` (the default), or Filament's
 * picker with `native(false)`, rendered by `date-time-picker-calendar.tsx`.
 */
export function DateTimePicker({ node }: FilamentComponentProps) {
    if (node.props.isNative) {
        return <NativeDateTimePicker node={node} />
    }

    return (
        <Suspense fallback={<LoadingDateTimePicker node={node} />}>
            <CalendarDateTimePicker node={node} />
        </Suspense>
    )
}

function LoadingDateTimePicker({ node }: FilamentComponentProps) {
    return (
        <FieldWrapper node={node}>
            <InputWrapper node={node} className="fi-fo-date-time-picker">
                <div
                    aria-busy="true"
                    className="fi-async-component fi-async-component-loading"
                >
                    <input
                        id={node.props.id}
                        type="text"
                        readOnly
                        disabled
                        className="fi-fo-date-time-picker-trigger fi-fo-date-time-picker-display-text-input"
                    />
                </div>
            </InputWrapper>
        </FieldWrapper>
    )
}

function NativeDateTimePicker({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<string | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const { hasInlinePrefix, hasInlineSuffix } = useInlineAffixes(node)
    const datalistOptions: string[] =
        !props.isDisabled && !props.isReadOnly
            ? (props.datalistOptions ?? [])
            : []

    return (
        <FieldWrapper node={node}>
            <InputWrapper node={node} className="fi-fo-date-time-picker">
                <input
                    {...accessibilityAttributes}
                    id={props.id}
                    type={props.type}
                    className={classNames('fi-input', {
                        'fi-input-has-inline-prefix': hasInlinePrefix,
                        'fi-input-has-inline-suffix': hasInlineSuffix,
                    })}
                    value={value ?? ''}
                    onChange={(event) => {
                        setValue(
                            event.target.value === ''
                                ? null
                                : event.target.value,
                        )
                        live.onChange(value)
                    }}
                    onBlur={live.onBlur}
                    autoFocus={props.isAutofocused}
                    disabled={props.isDisabled}
                    list={
                        datalistOptions.length ? `${props.id}-list` : undefined
                    }
                    max={props.maxDate ?? undefined}
                    min={props.minDate ?? undefined}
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
