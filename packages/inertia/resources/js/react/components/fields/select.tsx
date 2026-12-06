import {
    Select as SelectRoot,
    SelectContent,
    SelectEmpty,
    SelectGroup,
    SelectGroupLabel,
    SelectInput,
    SelectItem,
    SelectList,
    SelectTrigger,
} from '@ui-sdk/react/select'
import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type MouseEvent,
    type KeyboardEvent,
} from 'react'
import type { Text } from '../../../core/types.ts'
import { useFieldState, useModalLevel, usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, isFilled, plainText, textProps } from '../../utilities.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
} from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'
import { SortableItem, SortableList, withoutRole } from '../../sortable.tsx'

export type SelectOption = {
    value: string
    label: Text
    group: string | null
    isDisabled: boolean
}

type JsOption =
    | { value: string; label: string; isDisabled?: boolean }
    | { label: string; options: JsOption[] }

/** Options as `transformOptionsForJs()` returns them (search results), as the field's own option shape. */
export function fromJsOptions(
    options: JsOption[],
    isHtmlAllowed: boolean,
    group: string | null = null,
): SelectOption[] {
    return options.flatMap((option) =>
        'options' in option
            ? fromJsOptions(option.options, isHtmlAllowed, option.label)
            : [
                  {
                      value: String(option.value),
                      label: isHtmlAllowed
                          ? { html: String(option.label) }
                          : String(option.label),
                      group,
                      isDisabled: Boolean(option.isDisabled),
                  },
              ],
    )
}

function groupOptions(options: SelectOption[]) {
    const groups = new Map<string | null, SelectOption[]>()

    for (const option of options) {
        groups.set(option.group, [...(groups.get(option.group) ?? []), option])
    }

    return groups
}

function toStringValue(value: unknown): string | null {
    if (value === null || value === undefined || value === '') {
        return null
    }

    return String(value)
}

/**
 * The select field: the native `<select>` (`native()`, and not searchable, multiple or with HTML labels), or Filament's
 * select built on UI SDK's `Select` (keyboard, typeahead, top-layer listbox) with the markup of Filament's select
 * (`fi-select-input-ctn`, `fi-select-input-btn`, `fi-dropdown-panel`, `fi-select-input-option`, badges for several
 * values).
 */
export function Select({ node }: FilamentComponentProps) {
    return node.props.isNative ? (
        <NativeSelect node={node} />
    ) : (
        <CustomSelect node={node} />
    )
}

function NativeSelect({ node }: FilamentComponentProps) {
    const props = node.props
    const [value, setValue] = useFieldState<
        string | number | Array<string | number> | null
    >(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const options: SelectOption[] = props.options ?? []
    const groups = groupOptions(options)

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
                    value={toStringValue(value) ?? ''}
                    onChange={(event) => {
                        setValue(
                            event.target.value === ''
                                ? null
                                : event.target.value,
                        )

                        live.onChange(value)
                        live.onBlur()
                    }}
                    autoFocus={props.isAutofocused}
                    disabled={props.isDisabled}
                    required={props.isRequired && !props.isDisabled}
                >
                    {props.canSelectPlaceholder && (
                        <option value="">{props.placeholder ?? ''}</option>
                    )}

                    {!props.canSelectPlaceholder &&
                        toStringValue(value) === null && (
                            <option value="" disabled>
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

function CustomSelect({ node }: FilamentComponentProps) {
    const { callComponentMethod } = usePage()
    const nestingIndex = useModalLevel()
    const [state, setState] = useFieldState<unknown>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)

    return (
        <FieldWrapper node={node} className="fi-fo-select-wrp">
            <InputWrapper node={node} className="fi-fo-select">
                <SelectControl
                    props={node.props}
                    state={state}
                    accessibilityAttributes={accessibilityAttributes}
                    onCommit={(next) => {
                        setState(next)
                        live.onChange(state)
                        live.onBlur()
                    }}
                    callMethod={
                        node.key
                            ? <T,>(
                                  method: string,
                                  args: Record<string, unknown>,
                                  signal: AbortSignal,
                              ) =>
                                  callComponentMethod<T>(
                                      node.key ?? '',
                                      method,
                                      args,
                                      nestingIndex,
                                      signal,
                                  )
                            : null
                    }
                    methods={FIELD_METHODS}
                />
            </InputWrapper>
        </FieldWrapper>
    )
}

/** The methods of the select field that the browser calls through the page's `component` endpoint. */
const FIELD_METHODS = {
    searchResults: 'getSearchResultsForJs',
    optionLabel: 'getOptionLabel',
    optionLabels: 'getOptionLabelsForJs',
}

export type SelectControlMethodCaller = <T>(
    method: string,
    args: Record<string, unknown>,
    signal: AbortSignal,
) => Promise<{ result?: T }>

/**
 * Filament's JavaScript select (`fi-select-input`) as a control, shared by the select field and searchable select
 * columns: the state comes in and changes go out through `onCommit()`, and the server's search results and labels
 * are asked for with `callMethod()` (the page's `component` endpoint for a field, the `column-method` endpoint for a
 * column), with the names of the PHP methods in `methods`.
 */
export function SelectControl({
    props,
    state,
    accessibilityAttributes,
    onCommit,
    callMethod,
    methods,
}: {
    props: Record<string, any>
    state: unknown
    accessibilityAttributes: Record<string, string | undefined>
    onCommit: (next: unknown) => void
    callMethod: SelectControlMethodCaller | null
    methods: {
        searchResults: string
        optionLabel: string
        optionLabels: string
    }
}) {
    const isMultiple = Boolean(props.isMultiple)
    const isHtmlAllowed = Boolean(props.isHtmlAllowed)
    const isDisabled = Boolean(props.isDisabled)
    const hasDynamicSearchResults = Boolean(props.hasDynamicSearchResults)
    const staticOptions: SelectOption[] = props.options ?? []

    const [query, setQuery] = useState('')
    const [searchResults, setSearchResults] = useState<SelectOption[] | null>(
        null,
    )
    const [isSearching, setIsSearching] = useState(false)
    const [hasSearchError, setHasSearchError] = useState(false)
    const searchController = useRef<AbortController | null>(null)
    const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

    // Labels of values seen so far: the state's labels sent with the field, then options and search results.
    const labels = useRef(new Map<string, Text>())

    for (const [value, label] of Object.entries(
        (props.optionLabels ?? {}) as Record<string, Text>,
    )) {
        labels.current.set(value, label)
    }

    for (const option of [...staticOptions, ...(searchResults ?? [])]) {
        labels.current.set(option.value, option.label)
    }

    const values: string[] = isMultiple
        ? (Array.isArray(state) ? state : [])
              .map(toStringValue)
              .filter((value): value is string => value !== null)
        : []
    const value = isMultiple ? null : toStringValue(state)

    // Labels of values that are not known yet (a value set by a hook) are asked for once.
    const missingValues = (isMultiple ? values : value ? [value] : []).filter(
        (candidate) => !labels.current.has(candidate),
    )
    const [, setLabelsVersion] = useState(0)
    const missingKey = missingValues.join('\u0000')

    useEffect(() => {
        if (!missingKey || !callMethod) {
            return
        }

        const controller = new AbortController()

        callMethod<JsOption[] | string | null>(
            isMultiple ? methods.optionLabels : methods.optionLabel,
            isMultiple ? {} : { withDefault: false },
            controller.signal,
        )
            .then((response) => {
                const result = response.result

                if (Array.isArray(result)) {
                    for (const option of fromJsOptions(result, isHtmlAllowed)) {
                        labels.current.set(option.value, option.label)
                    }
                } else if (typeof result === 'string' && value) {
                    labels.current.set(
                        value,
                        isHtmlAllowed ? { html: result } : result,
                    )
                }

                setLabelsVersion((version) => version + 1)
            })
            .catch(() => {})

        return () => controller.abort()
    }, [missingKey])

    useEffect(
        () => () => {
            searchController.current?.abort()

            if (searchTimeout.current) {
                clearTimeout(searchTimeout.current)
            }
        },
        [],
    )

    const search = (nextQuery: string) => {
        setQuery(nextQuery)

        if (!hasDynamicSearchResults) {
            return
        }

        searchController.current?.abort()

        if (searchTimeout.current) {
            clearTimeout(searchTimeout.current)
        }

        if (nextQuery.trim() === '') {
            setSearchResults(null)
            setIsSearching(false)

            return
        }

        setIsSearching(true)

        searchTimeout.current = setTimeout(() => {
            const controller = new AbortController()
            searchController.current = controller

            if (!callMethod) {
                setIsSearching(false)

                return
            }

            callMethod<JsOption[]>(
                methods.searchResults,
                { search: nextQuery },
                controller.signal,
            )
                .then((response) => {
                    setSearchResults(
                        fromJsOptions(response.result ?? [], isHtmlAllowed),
                    )
                    setHasSearchError(false)
                    setIsSearching(false)
                })
                .catch((error: unknown) => {
                    if ((error as { name?: string })?.name === 'AbortError') {
                        return
                    }

                    setHasSearchError(true)
                    setIsSearching(false)
                })
        }, props.searchDebounce ?? 1000)
    }

    const isSearchingOnServer = hasDynamicSearchResults && query.trim() !== ''
    const visibleOptions = (
        isSearchingOnServer ? (searchResults ?? []) : staticOptions
    ).slice(0, props.optionsLimit ?? undefined)
    const groups = groupOptions(visibleOptions)
    const hasGroups = [...groups.keys()].some((group) => group !== null)
    const maxItems: number | null = props.maxItems ?? null
    const hasReachedMaxItems =
        isMultiple && maxItems !== null && values.length >= maxItems

    const labelOf = (candidate: string): Text =>
        labels.current.get(candidate) ?? candidate

    const commit = (next: unknown) => onCommit(next)

    const removeValue = (candidate: string) => {
        commit(values.filter((existing) => existing !== candidate))
    }

    // Badges reorder by dragging (or with the keyboard, from a focused badge) when `reorderable()`, as the
    // JavaScript select sets SortableJS up on them.
    const isReorderingBadges =
        isMultiple &&
        Boolean(props.isReorderable) &&
        !isDisabled &&
        values.length > 1

    const renderOption = (option: SelectOption) => (
        <SelectItem
            key={option.value}
            value={option.value}
            label={plainText(option.label)}
            disabled={
                option.isDisabled ||
                (hasReachedMaxItems && !values.includes(option.value))
            }
            render={<li />}
            className={(itemState: {
                highlighted: boolean
                disabled: boolean
            }) =>
                classNames('fi-dropdown-list-item', 'fi-select-input-option', {
                    'fi-selected': itemState.highlighted,
                    'fi-disabled': itemState.disabled,
                })
            }
        >
            <span {...textProps(option.label)} />
        </SelectItem>
    )

    const message: Text = isSearching
        ? props.searchingMessage
        : hasSearchError
          ? props.errorMessage
          : query.trim() !== ''
            ? props.noSearchResultsMessage
            : hasDynamicSearchResults && !props.hasInitialNoOptionsMessage
              ? props.searchPrompt
              : props.noOptionsMessage

    const placeholder = isFilled(props.placeholder) ? props.placeholder : null
    const canClear =
        !isMultiple && Boolean(props.canSelectPlaceholder) && value !== null

    const stopPropagation = (event: MouseEvent | KeyboardEvent) =>
        event.stopPropagation()

    const badges = isMultiple && values.length > 0 && (
        <div
            className="fi-select-input-value-badges-ctn"
            onClick={stopPropagation}
            onMouseDown={stopPropagation}
        >
            <SortableList
                ids={values}
                isEnabled={isReorderingBadges}
                strategy="grid"
                getLabel={(candidate) => plainText(labelOf(candidate))}
                onReorder={(keys) => commit(keys)}
            >
                {values.map((candidate) => (
                    <SortableItem key={candidate} id={candidate}>
                        {(sortable) => (
                            <span
                                ref={(element) => {
                                    sortable.itemRef(element)
                                    sortable.handleRef(element)
                                }}
                                data-value={candidate}
                                className={classNames(
                                    'fi-badge fi-size-md fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-200',
                                    {
                                        'fi-sortable-ghost':
                                            sortable.isDragging,
                                    },
                                )}
                                style={sortable.itemStyle}
                                {...withoutRole(sortable.handleAttributes)}
                                {...sortable.pointerListeners}
                                {...sortable.keyboardListeners}
                            >
                                <span className="fi-badge-label-ctn">
                                    <span
                                        className={classNames(
                                            'fi-badge-label',
                                            {
                                                'fi-wrapped':
                                                    props.canOptionLabelsWrap,
                                            },
                                        )}
                                        {...textProps(labelOf(candidate))}
                                    />
                                </span>
                                <button
                                    type="button"
                                    className={classNames(
                                        'fi-badge-delete-btn',
                                        {
                                            'fi-disabled': isDisabled,
                                        },
                                    )}
                                    disabled={isDisabled}
                                    aria-label={String(
                                        props.removeButtonLabel ?? '',
                                    ).replace(
                                        ':label',
                                        plainText(labelOf(candidate)),
                                    )}
                                    onClick={(event) => {
                                        event.stopPropagation()
                                        removeValue(candidate)
                                    }}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="fi-badge-delete-btn-icon"
                                    />
                                </button>
                            </span>
                        )}
                    </SortableItem>
                ))}
            </SortableList>
        </div>
    )

    const selectedDisplay = isMultiple ? (
        <div className="fi-select-input-value-ctn">
            {values.length > 0 ? (
                badges
            ) : (
                <span className="fi-select-input-placeholder">
                    {plainText(placeholder)}
                </span>
            )}
        </div>
    ) : (
        <div className="fi-select-input-value-ctn">
            {value !== null ? (
                <span
                    className="fi-select-input-value-label"
                    {...textProps(labelOf(value))}
                />
            ) : (
                <span className="fi-select-input-placeholder">
                    {plainText(placeholder)}
                </span>
            )}
        </div>
    )

    const summary = useMemo(
        () =>
            (isMultiple ? values : value ? [value] : [])
                .map((candidate) => plainText(labelOf(candidate)))
                .join(', '),
        [values.join('\u0000'), value, labels.current.size],
    )

    return (
        <div className="fi-select-input">
            <SelectRoot<string, boolean>
                multiple={isMultiple}
                value={isMultiple ? values : value}
                onValueChange={(next: unknown) => {
                    if (isMultiple) {
                        const nextValues = (next as string[]) ?? []

                        if (maxItems !== null && nextValues.length > maxItems) {
                            return
                        }

                        commit(nextValues)

                        return
                    }

                    commit((next as string | null) ?? null)
                }}
                query={query}
                onQueryChange={(next: string) => search(next)}
                filter={hasDynamicSearchResults ? false : 'contains'}
                status={
                    isSearching ? 'loading' : hasSearchError ? 'error' : 'idle'
                }
                disabled={isDisabled}
                required={props.isRequired && !isDisabled}
                itemToLabel={(candidate: string) =>
                    plainText(labelOf(candidate))
                }
            >
                <div
                    className={classNames('fi-select-input-ctn', {
                        'fi-select-input-ctn-option-labels-not-wrapped':
                            !props.canOptionLabelsWrap,
                        'fi-select-input-ctn-multiple': isMultiple,
                        'fi-select-input-ctn-reorderable':
                            isMultiple && props.isReorderable,
                        'fi-select-input-ctn-clearable': canClear,
                        'fi-disabled': isDisabled,
                    })}
                >
                    <SelectTrigger
                        {...accessibilityAttributes}
                        id={props.id}
                        className="fi-select-input-btn"
                        autoFocus={props.isAutofocused}
                    >
                        {isMultiple ? (
                            <span className="fi-sr-only">{summary}</span>
                        ) : (
                            selectedDisplay
                        )}
                    </SelectTrigger>

                    {isMultiple && selectedDisplay}

                    {canClear && (
                        <button
                            type="button"
                            className={classNames(
                                'fi-select-input-value-remove-btn',
                                { 'fi-disabled': isDisabled },
                            )}
                            aria-label={props.clearButtonLabel}
                            disabled={isDisabled}
                            onClick={(event) => {
                                event.stopPropagation()
                                commit(null)
                            }}
                        />
                    )}

                    <SelectContent
                        side={props.position === 'top' ? 'top' : 'bottom'}
                        align="start"
                        sideOffset={8}
                        className="fi-dropdown-panel fi-scrollable"
                    >
                        {props.isSearchable && (
                            <div className="fi-select-input-search-ctn">
                                <SelectInput
                                    className="fi-input"
                                    aria-label={props.searchLabel}
                                    placeholder={plainText(props.searchPrompt)}
                                />
                            </div>
                        )}

                        {hasReachedMaxItems && (
                            <div className="fi-select-input-max-items-message">
                                {props.maxItemsMessage}
                            </div>
                        )}

                        {(isSearching || hasSearchError) && (
                            <div
                                className="fi-select-input-message"
                                role="status"
                            >
                                {plainText(message)}
                            </div>
                        )}

                        {!isSearching && !hasSearchError && (
                            <SelectEmpty className="fi-select-input-message">
                                {plainText(message)}
                            </SelectEmpty>
                        )}

                        <SelectList
                            render={<ul />}
                            className={
                                hasGroups
                                    ? 'fi-select-input-options-ctn'
                                    : 'fi-dropdown-list'
                            }
                        >
                            {[...groups.entries()].map(([group, options]) =>
                                group === null ? (
                                    hasGroups ? (
                                        <li key="ungrouped" role="presentation">
                                            <ul
                                                className="fi-dropdown-list"
                                                role="presentation"
                                            >
                                                {options.map(renderOption)}
                                            </ul>
                                        </li>
                                    ) : (
                                        options.map(renderOption)
                                    )
                                ) : (
                                    <SelectGroup
                                        key={group}
                                        render={<li />}
                                        className="fi-select-input-option-group"
                                    >
                                        <SelectGroupLabel className="fi-dropdown-header">
                                            {group}
                                        </SelectGroupLabel>
                                        <ul className="fi-dropdown-list">
                                            {options.map(renderOption)}
                                        </ul>
                                    </SelectGroup>
                                ),
                            )}
                        </SelectList>
                    </SelectContent>
                </div>
            </SelectRoot>
        </div>
    )
}
