import type { Text } from './types.ts'

/** A select option as the field sends it. */
export type SelectOption = {
    value: string
    label: Text
    group: string | null
    isDisabled: boolean
}

export type JsOption =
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

export function groupOptions(options: SelectOption[]) {
    const groups = new Map<string | null, SelectOption[]>()

    for (const option of options) {
        groups.set(option.group, [...(groups.get(option.group) ?? []), option])
    }

    return groups
}

export function toStringValue(value: unknown): string | null {
    if (value === null || value === undefined || value === '') {
        return null
    }

    return String(value)
}


/** What a select calls on the server (the page's `component` endpoint for a field, `column-method` for a column). */
export type SelectMethodCaller = <T>(
    method: string,
    args: Record<string, unknown>,
    signal: AbortSignal,
) => Promise<{ result?: T }>

export type SelectMethods = {
    searchResults: string
    optionLabel: string
    optionLabels: string
}

export type SelectSearchState = {
    query: string
    searchResults: SelectOption[] | null
    isSearching: boolean
    hasSearchError: boolean
    /** Changes when a label is learnt, so adapters re-render labels. */
    labelsVersion: number
}

/** The selected values of a select's state: a list for a multiple select, one value (or `null`) otherwise. */
export function selectValues(
    state: unknown,
    isMultiple: boolean,
): { values: string[]; value: string | null } {
    return {
        values: isMultiple
            ? (Array.isArray(state) ? state : [])
                  .map(toStringValue)
                  .filter((value): value is string => value !== null)
            : [],
        value: isMultiple ? null : toStringValue(state),
    }
}

/**
 * The search and labels of Filament's JavaScript select, shared by the adapters: client-side search over the options
 * sent with the field, or the server's results (`getSearchResultsUsing()`), debounced by `searchDebounce()` and
 * cancelled when a newer search starts; and the labels of values seen so far (the state's, sent as `optionLabels`,
 * then options and results), asking the server once for values with no known label (set by a hook).
 */
export function createSelectSearch({
    getProps,
    getCallMethod,
    methods,
    onChange,
}: {
    getProps: () => Record<string, any>
    getCallMethod: () => SelectMethodCaller | null
    methods: SelectMethods
    onChange: () => void
}) {
    let state: SelectSearchState = {
        query: '',
        searchResults: null,
        isSearching: false,
        hasSearchError: false,
        labelsVersion: 0,
    }
    const labels = new Map<string, Text>()
    let searchController: AbortController | null = null
    let searchTimeout: ReturnType<typeof setTimeout> | null = null
    let labelsController: AbortController | null = null
    let missingKey = ''

    const update = (changes: Partial<SelectSearchState>) => {
        state = { ...state, ...changes }
        onChange()
    }

    const rememberLabels = () => {
        const props = getProps()

        for (const [value, label] of Object.entries(
            (props.optionLabels ?? {}) as Record<string, Text>,
        )) {
            labels.set(value, label)
        }

        for (const option of [
            ...((props.options ?? []) as SelectOption[]),
            ...(state.searchResults ?? []),
        ]) {
            labels.set(option.value, option.label)
        }
    }

    return {
        getState: () => state,
        labelOf: (value: string): Text => {
            rememberLabels()

            return labels.get(value) ?? value
        },
        search: (nextQuery: string) => {
            const props = getProps()

            update({ query: nextQuery })

            if (!props.hasDynamicSearchResults) {
                return
            }

            searchController?.abort()

            if (searchTimeout) {
                clearTimeout(searchTimeout)
            }

            if (nextQuery.trim() === '') {
                update({ searchResults: null, isSearching: false })

                return
            }

            update({ isSearching: true })

            searchTimeout = setTimeout(() => {
                const controller = new AbortController()
                const callMethod = getCallMethod()
                searchController = controller

                if (!callMethod) {
                    update({ isSearching: false })

                    return
                }

                callMethod<JsOption[]>(
                    methods.searchResults,
                    { search: nextQuery },
                    controller.signal,
                )
                    .then((response) =>
                        update({
                            searchResults: fromJsOptions(
                                response.result ?? [],
                                Boolean(getProps().isHtmlAllowed),
                            ),
                            hasSearchError: false,
                            isSearching: false,
                        }),
                    )
                    .catch((error: unknown) => {
                        if ((error as { name?: string })?.name === 'AbortError') {
                            return
                        }

                        update({ hasSearchError: true, isSearching: false })
                    })
            }, props.searchDebounce ?? 1000)
        },
        /** Asks the server for the labels of selected values with no known label, once per set of values. */
        loadMissingLabels: (values: string[], value: string | null) => {
            rememberLabels()

            const props = getProps()
            const isMultiple = Boolean(props.isMultiple)
            const missing = (isMultiple ? values : value ? [value] : []).filter(
                (candidate) => !labels.has(candidate),
            )
            const key = missing.join('\u0000')
            const callMethod = getCallMethod()

            if (key === missingKey) {
                return
            }

            missingKey = key
            labelsController?.abort()

            if (!key || !callMethod) {
                return
            }

            const controller = new AbortController()
            labelsController = controller
            const isHtmlAllowed = Boolean(props.isHtmlAllowed)

            callMethod<JsOption[] | string | null>(
                isMultiple ? methods.optionLabels : methods.optionLabel,
                isMultiple ? {} : { withDefault: false },
                controller.signal,
            )
                .then((response) => {
                    const result = response.result

                    if (Array.isArray(result)) {
                        for (const option of fromJsOptions(result, isHtmlAllowed)) {
                            labels.set(option.value, option.label)
                        }
                    } else if (typeof result === 'string' && value) {
                        labels.set(value, isHtmlAllowed ? { html: result } : result)
                    }

                    update({ labelsVersion: state.labelsVersion + 1 })
                })
                .catch(() => {})
        },
        dispose: () => {
            searchController?.abort()
            labelsController?.abort()

            if (searchTimeout) {
                clearTimeout(searchTimeout)
            }
        },
    }
}

/** The options a select shows: the server's results while searching on the server, else its own, limited. */
export function visibleSelectOptions(
    props: Record<string, any>,
    state: SelectSearchState,
): SelectOption[] {
    const isSearchingOnServer =
        Boolean(props.hasDynamicSearchResults) && state.query.trim() !== ''

    return (
        isSearchingOnServer
            ? (state.searchResults ?? [])
            : ((props.options ?? []) as SelectOption[])
    ).slice(0, props.optionsLimit ?? undefined)
}

/** The message a select's list shows: searching, the error, no results, the search prompt, or no options. */
export function selectMessage(
    props: Record<string, any>,
    state: SelectSearchState,
): Text {
    if (state.isSearching) {
        return props.searchingMessage
    }

    if (state.hasSearchError) {
        return props.errorMessage
    }

    if (state.query.trim() !== '') {
        return props.noSearchResultsMessage
    }

    return props.hasDynamicSearchResults && !props.hasInitialNoOptionsMessage
        ? props.searchPrompt
        : props.noOptionsMessage
}
