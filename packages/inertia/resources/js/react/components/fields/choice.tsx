import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Text } from '../../../core/types.ts'
import { useFieldError, useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    plainText,
    textProps,
} from '../../utilities.tsx'
import { Action } from '../actions/action.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { normalizeSearchText } from '../../../core/fields.ts'
import { useLiveUpdates } from './live.ts'

type ChoiceOption = {
    value: string
    label: Text
    description?: Text
    isDisabled: boolean
}

type GridAttributes = { class: string | null; style: string | null } | null

function isSameValue(a: unknown, b: string): boolean {
    if (a === null || a === undefined) {
        return false
    }

    if (typeof a === 'boolean') {
        return (a ? '1' : '0') === b
    }

    return String(a) === b
}

/**
 * Radio buttons, with the markup of `Radio::toEmbeddedHtml()`: native radio inputs in a `radiogroup`, laid out in the
 * field's grid columns (or inline).
 */
export function Radio({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<unknown>(node.statePath)
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const options: ChoiceOption[] = props.options ?? []
    const grid = props.gridAttributes as GridAttributes

    return (
        <FieldWrapper node={node} labelTag="div">
            <div
                {...accessibilityAttributes}
                role="radiogroup"
                aria-labelledby={
                    isFilled(props.label) ? `${props.id}-label` : undefined
                }
                aria-required={
                    props.isRequired && !props.isDisabled ? 'true' : undefined
                }
                className={classNames(grid?.class, 'fi-fo-radio', {
                    'fi-inline': props.isInline,
                })}
                style={parseStyle(grid?.style)}
            >
                {options.map((option, index) => (
                    <label key={option.value} className="fi-fo-radio-label">
                        <input
                            {...accessibilityAttributes}
                            type="radio"
                            id={`${props.id}-${option.value}`}
                            name={props.id}
                            value={option.value}
                            checked={isSameValue(value, option.value)}
                            autoFocus={index === 0 && props.isAutofocused}
                            disabled={props.isDisabled || option.isDisabled}
                            required={
                                props.isRequired &&
                                !props.isDisabled &&
                                !option.isDisabled
                            }
                            className={classNames(
                                'fi-radio-input',
                                error ? 'fi-invalid' : 'fi-valid',
                            )}
                            onChange={() => {
                                setValue(option.value)
                                live.onChange(value)
                                live.onBlur()
                            }}
                        />

                        <div className="fi-fo-radio-label-text">
                            <p {...textProps(option.label)} />

                            {isFilled(option.description) && (
                                <p
                                    className="fi-fo-radio-label-description"
                                    {...textProps(option.description)}
                                />
                            )}
                        </div>
                    </label>
                ))}
            </div>
        </FieldWrapper>
    )
}


/**
 * A checkbox list, with the markup of `CheckboxList::toEmbeddedHtml()`: an optional search field, "Select all" /
 * "Deselect all" (the component's own actions, run in the browser as Alpine runs them) and the options grid.
 */
export function CheckboxList({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<unknown[] | null>(node.statePath)
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const options: ChoiceOption[] = props.options ?? []
    const grid = props.gridAttributes as GridAttributes
    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const selected = (Array.isArray(value) ? value : []).map(String)

    useEffect(() => {
        const timeout = setTimeout(
            () => setDebouncedSearch(search),
            props.searchDebounce ?? 0,
        )

        return () => clearTimeout(timeout)
    }, [search])

    const normalizedSearch = normalizeSearchText(debouncedSearch)
    const visibleOptions = options.filter(
        (option) =>
            !normalizedSearch ||
            normalizeSearchText(plainText(option.label)).includes(
                normalizedSearch,
            ) ||
            normalizeSearchText(plainText(option.description ?? '')).includes(
                normalizedSearch,
            ),
    )
    const enabledVisibleValues = visibleOptions
        .filter((option) => !option.isDisabled)
        .map((option) => option.value)
    const areAllChecked =
        enabledVisibleValues.length > 0 &&
        enabledVisibleValues.every((candidate) => selected.includes(candidate))

    const update = (next: string[]) => {
        setValue(next)
        live.onChange(value)
        live.onBlur()
    }

    const toggleAll = () => {
        update(
            areAllChecked
                ? selected.filter(
                      (candidate) => !enabledVisibleValues.includes(candidate),
                  )
                : [...new Set([...selected, ...enabledVisibleValues])],
        )
    }

    return (
        <FieldWrapper node={node} labelTag="div">
            <div
                role="group"
                aria-describedby={accessibilityAttributes['aria-describedby']}
                aria-labelledby={
                    isFilled(props.label) ? `${props.id}-label` : undefined
                }
                className="fi-fo-checkbox-list"
            >
                {props.isSearchable && (
                    <div className="fi-input-wrp fi-fo-checkbox-list-search-input-wrp">
                        <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                            <Icon
                                icon={props.searchIcon}
                                className="fi-color-gray fi-text-color-500"
                            />
                        </div>
                        <div className="fi-input-wrp-content-ctn">
                            <input
                                type="search"
                                aria-label={plainText(props.searchPrompt)}
                                placeholder={plainText(props.searchPrompt)}
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                className="fi-input fi-input-has-inline-prefix"
                            />
                        </div>
                    </div>
                )}

                {props.selectAllAction && options.length > 0 && (
                    <div className="fi-fo-checkbox-list-actions">
                        <span>
                            <Action
                                node={
                                    (areAllChecked
                                        ? props.deselectAllAction
                                        : props.selectAllAction) as never
                                }
                                onClick={toggleAll}
                            />
                        </span>
                    </div>
                )}

                <div
                    className={classNames(
                        grid?.class,
                        'fi-fo-checkbox-list-options',
                    )}
                    style={{
                        ...parseStyle(grid?.style),
                        ...(props.isSearchable && visibleOptions.length === 0
                            ? { display: 'none' }
                            : {}),
                    }}
                >
                    {visibleOptions.map((option) => (
                        <div
                            key={option.value}
                            className="fi-fo-checkbox-list-option-ctn"
                        >
                            <label className="fi-fo-checkbox-list-option">
                                <input
                                    {...accessibilityAttributes}
                                    type="checkbox"
                                    value={option.value}
                                    checked={selected.includes(option.value)}
                                    disabled={
                                        props.isDisabled || option.isDisabled
                                    }
                                    className={classNames(
                                        'fi-checkbox-input',
                                        error ? 'fi-invalid' : 'fi-valid',
                                    )}
                                    onChange={(event) =>
                                        update(
                                            event.target.checked
                                                ? [...selected, option.value]
                                                : selected.filter(
                                                      (candidate) =>
                                                          candidate !==
                                                          option.value,
                                                  ),
                                        )
                                    }
                                />

                                <div className="fi-fo-checkbox-list-option-text">
                                    <span
                                        className="fi-fo-checkbox-list-option-label"
                                        {...textProps(option.label)}
                                    />

                                    {isFilled(option.description) && (
                                        <p
                                            className="fi-fo-checkbox-list-option-description"
                                            {...textProps(option.description)}
                                        />
                                    )}
                                </div>
                            </label>
                        </div>
                    ))}
                </div>

                {props.isSearchable &&
                    debouncedSearch &&
                    visibleOptions.length === 0 && (
                        <div
                            role="status"
                            aria-live="polite"
                            className="fi-fo-checkbox-list-no-search-results-message"
                            {...textProps(props.noSearchResultsMessage)}
                        />
                    )}
            </div>
        </FieldWrapper>
    )
}

type ToggleButtonOption = ChoiceOption & {
    icon: string | null
    tooltip: Text
    class: string | null
    style: string | null
}

/**
 * Toggle buttons, with the markup of `ToggleButtons::toEmbeddedHtml()` (or the grouped variant, a `fi-btn-group`):
 * native radio or checkbox inputs with `fi-btn` labels, or, when one value can be unselected (not required and not
 * multiple), buttons with `aria-pressed`.
 */
export function ToggleButtons({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<unknown>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const options: ToggleButtonOption[] = props.options ?? []
    const grid = props.gridAttributes as GridAttributes
    const isMultiple = Boolean(props.isMultiple)
    const isRequired = Boolean(props.isRequired)
    const isToggleButton = !isMultiple && !isRequired
    const isGrouped = Boolean(props.isGrouped)
    const selected = isMultiple
        ? (Array.isArray(value) ? value : []).map(String)
        : []

    const update = (next: unknown) => {
        setValue(next)
        live.onChange(value)
        live.onBlur()
    }

    const isSelected = (option: ToggleButtonOption) =>
        isMultiple
            ? selected.includes(option.value)
            : isSameValue(value, option.value)

    const renderButton = (option: ToggleButtonOption, index: number) => {
        const inputId = `${props.id}-${option.value}`
        const content = (
            <>
                <Icon icon={option.icon} size={props.iconSize ?? 'md'} />
                {!props.areButtonLabelsHidden && (
                    <span {...textProps(option.label)} />
                )}
            </>
        )
        const ariaLabel = props.areButtonLabelsHidden
            ? plainText(option.label)
            : undefined

        const button = isToggleButton ? (
            <button
                type="button"
                id={inputId}
                autoFocus={index === 0 && props.isAutofocused}
                aria-pressed={isSelected(option) ? 'true' : 'false'}
                aria-disabled={option.isDisabled ? 'true' : undefined}
                aria-label={ariaLabel}
                aria-describedby={accessibilityAttributes['aria-describedby']}
                disabled={option.isDisabled && !isFilled(option.tooltip)}
                className={option.class ?? undefined}
                style={parseStyle(option.style)}
                onClick={() => {
                    if (option.isDisabled) {
                        return
                    }

                    update(isSelected(option) ? null : option.value)
                }}
            >
                {content}
            </button>
        ) : (
            <label
                htmlFor={inputId}
                aria-disabled={option.isDisabled ? 'true' : undefined}
                aria-label={ariaLabel}
                className={option.class ?? undefined}
                style={parseStyle(option.style)}
            >
                {content}
            </label>
        )

        const input = isToggleButton ? null : (
            <input
                {...accessibilityAttributes}
                id={inputId}
                name={isMultiple ? undefined : props.id}
                type={isMultiple ? 'checkbox' : 'radio'}
                value={option.value}
                autoFocus={index === 0 && props.isAutofocused}
                disabled={option.isDisabled}
                aria-label={ariaLabel}
                required={!isMultiple && isRequired && !option.isDisabled}
                checked={isSelected(option)}
                className="fi-fo-toggle-buttons-input"
                onChange={(event) => {
                    if (isMultiple) {
                        update(
                            event.target.checked
                                ? [...selected, option.value]
                                : selected.filter(
                                      (candidate) => candidate !== option.value,
                                  ),
                        )

                        return
                    }

                    update(option.value)
                }}
            />
        )

        const trigger = isFilled(option.tooltip) ? (
            <Tooltip content={option.tooltip} render={button} />
        ) : (
            button
        )

        if (isGrouped) {
            return (
                <ToggleButtonFragment key={option.value}>
                    {input}
                    {trigger}
                </ToggleButtonFragment>
            )
        }

        return (
            <div key={option.value} className="fi-fo-toggle-buttons-btn-ctn">
                {input}
                {trigger}
            </div>
        )
    }

    return (
        <FieldWrapper
            node={node}
            className="fi-fo-toggle-buttons-wrp"
            labelTag="div"
        >
            <div
                aria-describedby={accessibilityAttributes['aria-describedby']}
                aria-invalid={
                    !isMultiple && isRequired
                        ? accessibilityAttributes['aria-invalid']
                        : undefined
                }
                aria-labelledby={
                    isFilled(props.label) ? `${props.id}-label` : undefined
                }
                aria-required={
                    !isMultiple && isRequired && !props.isDisabled
                        ? 'true'
                        : undefined
                }
                role={!isMultiple && isRequired ? 'radiogroup' : 'group'}
                className={classNames(grid?.class, 'fi-fo-toggle-buttons', {
                    'fi-btn-group': isGrouped,
                    'fi-inline': !isGrouped && props.isInline,
                    'fi-width-full': props.isFullWidth,
                })}
                style={parseStyle(grid?.style)}
            >
                {options.map(renderButton)}
            </div>
        </FieldWrapper>
    )
}

function ToggleButtonFragment({ children }: { children: ReactNode }) {
    return <>{children}</>
}

/**
 * A hidden field, as `Hidden::toEmbeddedHtml()`: an `<input type="hidden">` holding the state.
 */
export function Hidden({ node }: FilamentComponentProps) {
    const [value] = useFieldState<unknown>(node.statePath)
    const element = useRef<HTMLInputElement>(null)

    return (
        <input
            ref={element}
            id={node.props.id}
            type="hidden"
            className="fi-fo-hidden"
            value={value === null || value === undefined ? '' : String(value)}
            readOnly
        />
    )
}

