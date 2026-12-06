import {
    useEffect,
    useId,
    useState,
    useSyncExternalStore,
    type MouseEvent,
    type ReactNode,
} from 'react'
import {
    callColumnMethod,
    createEditableCell,
    editableCellAccessibility,
    SELECT_COLUMN_METHODS,
    selectColumnOptionLabels,
    type EditableCellProps,
} from '../../../core/editable-cell.ts'
import { applyMask } from '../../../core/mask.ts'
import type { HtmlAttributes, Text } from '../../../core/types.ts'
import { classNames } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'
import { attributeProps, type ColumnComponentProps } from './columns.tsx'
import { fromJsOptions, SelectControl } from '../fields/select.tsx'
import { useTable } from './table-context.tsx'

/**
 * The state of an editable cell (`createEditableCell()` in the shared core): the value shown, the last save's error
 * and status, and whether a save is in flight.
 */
export function useEditableCell(props: EditableCellProps) {
    const table = useTable()
    const propsRef = useRefValue(props)
    const tableRef = useRefValue(table)
    const [cell] = useState(() =>
        createEditableCell(
            () => propsRef.current,
            () => tableRef.current,
        ),
    )
    const current = useSyncExternalStore(cell.subscribe, cell.getState)
    const errorId = useId()

    useEffect(() => cell.serverStateChanged(), [props.state])

    const feedback = (
        <>
            {current.error !== undefined && (
                <p id={errorId} className="fi-sr-only">
                    {current.error}
                </p>
            )}
            <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="fi-sr-only"
            >
                {current.status ?? ''}
            </p>
        </>
    )

    return {
        state: current.state,
        setState: cell.setState,
        save: cell.save,
        error: current.error,
        isLoading: current.isLoading,
        isDisabled: props.isDisabled || current.isLoading,
        clearError: cell.clearError,
        // The tooltip is the column's own, replaced by the error while there is one.
        tooltip: (current.error ?? props.tooltip) as Text,
        accessibility: editableCellAccessibility(props, current, errorId),
        feedback,
    }
}

/** A ref always holding the latest value, read by the shared core's getters. */
function useRefValue<T>(value: T): { current: T } {
    const [ref] = useState(() => ({ current: value }))
    ref.current = value

    return ref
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
                                    optionLabels: selectColumnOptionLabels(
                                        value,
                                        props.optionLabel,
                                        isHtmlAllowed,
                                    ),
                                }}
                                state={value}
                                accessibilityAttributes={cell.accessibility}
                                onCommit={(next) => void cell.save(next ?? '')}
                                callMethod={<T,>(
                                    method: string,
                                    args: Record<string, unknown>,
                                    signal: AbortSignal,
                                ) =>
                                    callColumnMethod<T>(
                                        props,
                                        table.host,
                                        method,
                                        args,
                                        signal,
                                    )
                                }
                                methods={SELECT_COLUMN_METHODS}
                            />
                        </div>
                    }
                />
            </div>

            {cell.feedback}
        </div>
    )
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
