import {
    useEffect,
    useId,
    useState,
    type MouseEvent,
    type ReactNode,
} from 'react'
import {
    requestPageData,
    updateColumnStateRequest,
} from '../../../core/http.ts'
import { applyMask } from '../../../core/mask.ts'
import type { HtmlAttributes, Text } from '../../../core/types.ts'
import { classNames } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'
import { attributeProps, type ColumnComponentProps } from './columns.tsx'
import { fromJsOptions, SelectControl } from '../fields/select.tsx'
import { useTable } from './table-context.tsx'

/** What every editable column's cell receives (`CanUpdateState::getEditableFrontendCellProps()`). */
type EditableCellProps = {
    name: string
    recordKey: string
    state: unknown
    isDisabled: boolean
    ariaLabel: string
    tooltip: Text
    messages: { saving: string; saved: string; failure: string }
    attributes: HtmlAttributes
    inputAttributes?: HtmlAttributes
}

function normalize(value: unknown): string {
    if (value === null || value === undefined) {
        return ''
    }

    return typeof value === 'boolean' ? (value ? '1' : '0') : String(value)
}

/**
 * The state of an editable cell, as Filament's `editableTableColumn` Alpine component keeps it: the value shown,
 * the error of the last save (shown as the input's tooltip and announced), a status for assistive technology, and
 * whether a save is in flight (the input is disabled meanwhile). A new value is posted to the page's `column`
 * endpoint; after a successful save the table is reloaded, so the cell shows the state the server kept (mutators
 * and `updateStateUsing()` included). A failed save keeps the value that was entered.
 */
export function useEditableCell(props: EditableCellProps) {
    const table = useTable()
    const [state, setState] = useState<unknown>(props.state)
    const [error, setError] = useState<string | undefined>(undefined)
    const [status, setStatus] = useState<string | undefined>(undefined)
    const [isLoading, setIsLoading] = useState(false)
    const errorId = useId()

    // A reload that brings a different server state (after a save, or any table visit) shows it.
    useEffect(() => {
        if (!isLoading) {
            setState(props.state)
        }
    }, [props.state])

    const save = async (value: unknown) => {
        setState(value)

        if (isLoading || props.isDisabled) {
            return
        }

        if (normalize(value) === normalize(props.state)) {
            setError(undefined)

            return
        }

        setError(undefined)
        setIsLoading(true)
        setStatus(props.messages.saving)

        try {
            const response = await updateColumnStateRequest({
                _column: props.name,
                _record: props.recordKey,
                _value: value,
                _table: table.host,
            })

            if (response.error) {
                setError(response.error)
                setStatus(response.error)
                setIsLoading(false)

                return
            }

            setStatus(props.messages.saved)
            table.reload(() => setIsLoading(false))
        } catch {
            setError(props.messages.failure)
            setStatus(props.messages.failure)
            setIsLoading(false)
        }
    }

    const feedback = (
        <>
            {error !== undefined && (
                <p id={errorId} className="fi-sr-only">
                    {error}
                </p>
            )}
            <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="fi-sr-only"
            >
                {status ?? ''}
            </p>
        </>
    )

    return {
        state,
        setState,
        save,
        error,
        isLoading,
        isDisabled: props.isDisabled || isLoading,
        clearError: () => {
            if (!isLoading) {
                setError(undefined)
                setStatus(undefined)
            }
        },
        // The tooltip is the column's own, replaced by the error while there is one.
        tooltip: (error ?? props.tooltip) as Text,
        accessibility: {
            'aria-label': props.ariaLabel,
            'aria-invalid': error ? ('true' as const) : undefined,
            'aria-busy': isLoading ? ('true' as const) : undefined,
            'aria-describedby': error !== undefined ? errorId : undefined,
        },
        feedback,
    }
}

const stopClick = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
}

function Affix({
    side,
    icon,
    iconAttributes,
    label,
    isInline,
}: {
    side: 'prefix' | 'suffix'
    icon: string | null
    iconAttributes: HtmlAttributes
    label: string | null
    isInline: boolean
}): ReactNode {
    if (!icon && !label) {
        return null
    }

    const iconElement = icon ? (
        <Icon
            icon={icon}
            className={iconAttributes.class}
            style={iconAttributes.style}
        />
    ) : null
    const labelElement = label ? (
        <span className="fi-input-wrp-label">{label}</span>
    ) : null

    return side === 'prefix' ? (
        <div
            className={classNames(
                'fi-input-wrp-prefix fi-input-wrp-prefix-has-content',
                {
                    'fi-inline': isInline,
                    'fi-input-wrp-prefix-has-label': Boolean(label),
                },
            )}
        >
            {iconElement}
            {labelElement}
        </div>
    ) : (
        <div
            className={classNames('fi-input-wrp-suffix', {
                'fi-inline': isInline,
                'fi-input-wrp-suffix-has-label': Boolean(label),
            })}
        >
            {labelElement}
            {iconElement}
        </div>
    )
}

/**
 * Renders a `TextInputColumn` cell with the markup of `TextInputColumn::toEmbeddedHtml()`. As `x-model.lazy`,
 * the value is saved when the input changes and loses focus, or on Enter.
 */
export function TextInputColumn({ node }: ColumnComponentProps) {
    const props = node.props as EditableCellProps & {
        type: string
        mask: string | { code: string } | null
        inputMode: string | null
        step: string | number | null
        placeholder: string | null
        prefixIcon: string | null
        prefixIconAttributes: HtmlAttributes
        prefixLabel: string | null
        isPrefixInline: boolean
        suffixIcon: string | null
        suffixIconAttributes: HtmlAttributes
        suffixLabel: string | null
        isSuffixInline: boolean
    }
    const cell = useEditableCell(props)
    const value =
        cell.state === null || cell.state === undefined
            ? ''
            : String(cell.state)

    return (
        <div {...attributeProps(props.attributes)}>
            <div
                className={classNames('fi-input-wrp', {
                    'fi-disabled': cell.isDisabled,
                    'fi-invalid': cell.error !== undefined,
                })}
                onClick={stopClick}
            >
                <Affix
                    side="prefix"
                    icon={props.prefixIcon}
                    iconAttributes={props.prefixIconAttributes}
                    label={props.prefixLabel}
                    isInline={props.isPrefixInline}
                />

                <div className="fi-input-wrp-content-ctn">
                    <Tooltip
                        content={cell.tooltip}
                        render={
                            <input
                                {...attributeProps(props.inputAttributes)}
                                {...cell.accessibility}
                                type={props.type}
                                inputMode={
                                    (props.inputMode ?? undefined) as any
                                }
                                step={props.step ?? undefined}
                                placeholder={props.placeholder ?? undefined}
                                disabled={cell.isDisabled}
                                value={value}
                                onChange={(event) => {
                                    cell.clearError()
                                    cell.setState(
                                        props.mask
                                            ? applyMask(
                                                  props.mask,
                                                  event.target.value,
                                              )
                                            : event.target.value,
                                    )
                                }}
                                onBlur={(event) =>
                                    cell.save(event.target.value)
                                }
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        event.preventDefault()
                                        cell.save(event.currentTarget.value)
                                    }
                                }}
                            />
                        }
                    />
                </div>

                <Affix
                    side="suffix"
                    icon={props.suffixIcon}
                    iconAttributes={props.suffixIconAttributes}
                    label={props.suffixLabel}
                    isInline={props.isSuffixInline}
                />
            </div>

            {cell.feedback}
        </div>
    )
}

type SelectOption = { value: string; label: string; isDisabled: boolean }

/**
 * Renders a `SelectColumn` cell inside Filament's input wrapper, saving when the selection changes: a native select,
 * or, for a searchable (or `native(false)`) column, Filament's JavaScript select, the same control as the select
 * field's.
 */
export function SelectColumn(componentProps: ColumnComponentProps) {
    return componentProps.node.props.isNative === false ? (
        <JsSelectColumn {...componentProps} />
    ) : (
        <NativeSelectColumn {...componentProps} />
    )
}

/**
 * A searchable `SelectColumn` cell: the select field's control (`SelectControl`), with the options and the state's
 * label sent with the cell, and server search results and missing labels asked for through the page's
 * `column-method` endpoint, which calls the column's exposed `getOptionsSearchResultsForJs()`, `getOptionLabel()`
 * and `getOptionsForJs()` for this record.
 */
function JsSelectColumn({ node }: ColumnComponentProps) {
    const props = node.props as EditableCellProps & Record<string, any>
    const table = useTable()
    const cell = useEditableCell(props)
    const isHtmlAllowed = Boolean(props.isHtmlAllowed)
    const value =
        cell.state === null || cell.state === undefined || cell.state === ''
            ? null
            : String(cell.state)

    return (
        <div {...attributeProps(props.attributes)}>
            <div
                className={classNames('fi-input-wrp', {
                    'fi-disabled': cell.isDisabled,
                    'fi-invalid': cell.error !== undefined,
                })}
                onClick={(event) => event.stopPropagation()}
            >
                <Tooltip
                    content={cell.tooltip}
                    render={
                        <div>
                            <SelectControl
                                props={{
                                    ...props,
                                    isDisabled: cell.isDisabled,
                                    isMultiple: false,
                                    isRequired: false,
                                    options: fromJsOptions(
                                        props.jsOptions ?? [],
                                        isHtmlAllowed,
                                    ),
                                    optionLabels:
                                        value !== null &&
                                        props.optionLabel !== null &&
                                        props.optionLabel !== undefined
                                            ? {
                                                  [value]: isHtmlAllowed
                                                      ? {
                                                            html: props.optionLabel,
                                                        }
                                                      : props.optionLabel,
                                              }
                                            : {},
                                }}
                                state={value}
                                accessibilityAttributes={cell.accessibility}
                                onCommit={(next) => void cell.save(next ?? '')}
                                callMethod={<T,>(
                                    method: string,
                                    args: Record<string, unknown>,
                                    signal: AbortSignal,
                                ) =>
                                    requestPageData<{ result?: T }>(
                                        'column-method',
                                        {
                                            method: 'POST',
                                            body: {
                                                _column: props.name,
                                                _record: props.recordKey,
                                                _columnMethod: method,
                                                _arguments: args,
                                                _table: table.host,
                                            },
                                            signal,
                                        },
                                    )
                                }
                                methods={COLUMN_METHODS}
                            />
                        </div>
                    }
                />
            </div>

            {cell.feedback}
        </div>
    )
}

/** The methods of a select column that the browser calls through the page's `column-method` endpoint. */
const COLUMN_METHODS = {
    searchResults: 'getOptionsSearchResultsForJs',
    optionLabel: 'getOptionLabel',
    optionLabels: 'getOptionsForJs',
}

function NativeSelectColumn({ node }: ColumnComponentProps) {
    const props = node.props as EditableCellProps & {
        options: Array<
            SelectOption | { label: string; options: SelectOption[] }
        >
        canSelectPlaceholder: boolean
        placeholder: string | null
    }
    const cell = useEditableCell(props)
    const value =
        cell.state === null || cell.state === undefined
            ? ''
            : String(cell.state)

    const option = (option: SelectOption) => (
        <option
            key={option.value}
            value={option.value}
            disabled={option.isDisabled}
        >
            {option.label}
        </option>
    )

    return (
        <div {...attributeProps(props.attributes)}>
            <div
                className={classNames('fi-input-wrp', {
                    'fi-disabled': cell.isDisabled,
                    'fi-invalid': cell.error !== undefined,
                })}
                onClick={(event) => event.stopPropagation()}
            >
                <Tooltip
                    content={cell.tooltip}
                    render={
                        <select
                            {...attributeProps(props.inputAttributes)}
                            {...cell.accessibility}
                            disabled={cell.isDisabled}
                            value={value}
                            onChange={(event) => cell.save(event.target.value)}
                        >
                            {(props.canSelectPlaceholder || value === '') && (
                                <option value="">{props.placeholder}</option>
                            )}
                            {props.options.map((entry) =>
                                'options' in entry ? (
                                    <optgroup
                                        key={entry.label}
                                        label={entry.label}
                                    >
                                        {entry.options.map(option)}
                                    </optgroup>
                                ) : (
                                    option(entry)
                                ),
                            )}
                        </select>
                    }
                />
            </div>

            {cell.feedback}
        </div>
    )
}

/**
 * Renders a `ToggleColumn` cell with the switch markup of `ToggleColumn::toEmbeddedHtml()`: a `role="switch"`
 * element with the on or off classes and icons, toggled by a click, Enter or Space.
 */
export function ToggleColumn({ node }: ColumnComponentProps) {
    const props = node.props as EditableCellProps & {
        onClass: string
        offClass: string
        onIcon: string | null
        offIcon: string | null
    }
    const cell = useEditableCell(props)
    const isOn = Boolean(cell.state)

    const toggle = () => {
        if (cell.isDisabled) {
            return
        }

        cell.clearError()
        cell.save(!isOn)
    }

    return (
        <div {...attributeProps(props.attributes)}>
            <Tooltip
                content={cell.tooltip}
                render={
                    <div
                        role="switch"
                        aria-checked={isOn ? 'true' : 'false'}
                        tabIndex={props.isDisabled ? -1 : 0}
                        aria-disabled={cell.isDisabled ? 'true' : undefined}
                        {...cell.accessibility}
                        className={classNames(
                            'fi-toggle',
                            isOn ? props.onClass : props.offClass,
                        )}
                        onClick={(event) => {
                            stopClick(event)
                            toggle()
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                stopClick(event as unknown as MouseEvent)
                                toggle()
                            }
                        }}
                    />
                }
            >
                <div>
                    <div aria-hidden="true">
                        {props.offIcon && (
                            <Icon icon={props.offIcon} size="xs" />
                        )}
                    </div>
                    <div aria-hidden="true">
                        {props.onIcon && <Icon icon={props.onIcon} size="xs" />}
                    </div>
                </div>
            </Tooltip>

            {cell.feedback}
        </div>
    )
}

/**
 * Renders a `CheckboxColumn` cell with the markup of `CheckboxColumn::toEmbeddedHtml()`, saving when it changes.
 */
export function CheckboxColumn({ node }: ColumnComponentProps) {
    const props = node.props as EditableCellProps
    const cell = useEditableCell(props)

    return (
        <div
            {...attributeProps(props.attributes)}
            onClick={(event) => event.stopPropagation()}
        >
            <Tooltip
                content={cell.tooltip}
                render={
                    <input
                        type="checkbox"
                        {...attributeProps(props.inputAttributes)}
                        {...cell.accessibility}
                        className={classNames(props.inputAttributes?.class, {
                            'fi-valid': !cell.error,
                            'fi-invalid': Boolean(cell.error),
                        })}
                        disabled={cell.isDisabled}
                        checked={Boolean(cell.state)}
                        onChange={(event) => {
                            cell.clearError()
                            cell.save(event.target.checked)
                        }}
                    />
                }
            />

            {cell.feedback}
        </div>
    )
}

export const editableColumnComponents = {
    'Filament\\Tables\\Columns\\TextInputColumn': TextInputColumn,
    'Filament\\Tables\\Columns\\SelectColumn': SelectColumn,
    'Filament\\Tables\\Columns\\ToggleColumn': ToggleColumn,
    'Filament\\Tables\\Columns\\CheckboxColumn': CheckboxColumn,
}
