import { router } from '@inertiajs/react'
import { useEffect, useId, useRef, useState } from 'react'
import { matchesKeyBinding, requestPageData } from '../../../core/http.ts'
import type { Text } from '../../../core/types.ts'
import { isFilled, textProps } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'

export type GlobalSearchNode = {
    label: string
    placeholder: string
    instructions: string
    resultsLabel: string
    loadingMessage: string
    failureMessage: string
    debounce: number
    keyBindings: string[]
    suffix: string | null
    icon: string | null
}

export type GlobalSearchResults = {
    query: string
    message: string
    categories: Array<{
        label: string
        results: Array<{
            title: Text
            url: string
            details: Array<{ label: string | null; value: string }>
        }>
    }>
}

const IS_APPLE =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)

/**
 * The panel's global search field (`filament-panels::livewire.global-search`): the search term is sent to the
 * page's `global-search` endpoint, debounced as the panel configures it, and the results come back as data. Arrow
 * keys move between the field and the results, Escape closes them, and the panel's key bindings focus the field.
 */
export function GlobalSearch({ search }: { search: GlobalSearchNode }) {
    const id = `global-search-${useId().replace(/:/g, '')}`
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<GlobalSearchResults | null>(null)
    const [isOpen, setIsOpen] = useState(false)
    const [status, setStatus] = useState('')
    const input = useRef<HTMLInputElement>(null)
    const container = useRef<HTMLDivElement>(null)
    const request = useRef<AbortController | null>(null)

    useEffect(() => {
        const focusField = (event: KeyboardEvent) => {
            if (search.keyBindings.some((binding) => matchesKeyBinding(event, binding, IS_APPLE))) {
                event.preventDefault()
                input.current?.focus()
            }
        }

        document.addEventListener('keydown', focusField)

        return () => document.removeEventListener('keydown', focusField)
    }, [search.keyBindings])

    useEffect(() => {
        const term = query.trim()

        request.current?.abort()

        if (!term) {
            setResults(null)
            setIsOpen(false)

            return
        }

        const timeout = setTimeout(() => {
            const controller = new AbortController()
            request.current = controller
            setStatus(search.loadingMessage)

            requestPageData<GlobalSearchResults>('global-search', {
                query: { _globalSearch: term },
                signal: controller.signal,
            })
                .then((response) => {
                    setResults(response)
                    setIsOpen(true)
                    setStatus(response.message)
                })
                .catch((error: unknown) => {
                    if ((error as Error).name !== 'AbortError') {
                        setStatus(search.failureMessage)
                    }
                })
        }, search.debounce)

        return () => clearTimeout(timeout)
    }, [query])

    useEffect(() => {
        const dismiss = (event: MouseEvent) => {
            if (!container.current?.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }

        document.addEventListener('click', dismiss)

        return () => document.removeEventListener('click', dismiss)
    }, [])

    const links = (): HTMLElement[] =>
        Array.from(
            container.current?.querySelectorAll<HTMLElement>(
                '.fi-global-search-result-link',
            ) ?? [],
        )

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') {
            if (isOpen) {
                event.preventDefault()
                setIsOpen(false)
                input.current?.focus()
            }

            return
        }

        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return
        }

        const items = links()

        if (!items.length) {
            return
        }

        event.preventDefault()
        setIsOpen(true)

        const index = items.indexOf(document.activeElement as HTMLElement)

        if (event.key === 'ArrowDown') {
            items[index < 0 ? 0 : Math.min(index + 1, items.length - 1)]?.focus()

            return
        }

        if (index <= 0) {
            input.current?.focus()

            return
        }

        items[index - 1]?.focus()
    }

    const visit = (event: React.MouseEvent<HTMLAnchorElement>, url: string) => {
        setIsOpen(false)

        if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            new URL(url, window.location.href).origin !== window.location.origin
        ) {
            return
        }

        event.preventDefault()
        router.visit(url)
    }

    return (
        <div className="fi-global-search-ctn">
            <div
                ref={container}
                className="fi-global-search"
                onKeyDown={onKeyDown}
                onFocus={(event) => {
                    if (event.target === input.current && results) {
                        setIsOpen(true)
                    }
                }}
            >
                <div className="fi-global-search-field">
                    <label htmlFor={`${id}-input`} className="fi-sr-only">
                        {search.label}
                    </label>

                    <div className="fi-input-wrp">
                        <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                            <Icon icon={search.icon} className="fi-color-gray" />
                        </div>

                        <div className="fi-input-wrp-content-ctn">
                            <input
                                ref={input}
                                autoComplete="off"
                                maxLength={1000}
                                placeholder={search.placeholder}
                                type="search"
                                id={`${id}-input`}
                                aria-controls={`${id}-results`}
                                aria-describedby={`${id}-instructions`}
                                className="fi-input fi-input-has-inline-prefix"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                            />
                        </div>

                        {isFilled(search.suffix) && (
                            <div className="fi-input-wrp-suffix fi-inline fi-input-wrp-suffix-has-label">
                                <span className="fi-input-wrp-label">
                                    {search.suffix}
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                <p id={`${id}-instructions`} className="fi-sr-only">
                    {search.instructions}
                </p>

                <p role="status" aria-atomic="true" className="fi-sr-only">
                    {status}
                </p>

                <div
                    id={`${id}-results`}
                    role="region"
                    aria-label={search.resultsLabel}
                    data-query={results?.query ?? ''}
                    data-has-results={results ? 'true' : 'false'}
                    style={isOpen ? undefined : { display: 'none' }}
                    inert={!isOpen}
                    aria-hidden={!isOpen}
                    onMouseDown={(event) => event.preventDefault()}
                    className="fi-global-search-results-ctn"
                >
                    {results &&
                        (results.categories.length === 0 ? (
                            <p className="fi-global-search-no-results-message">
                                {results.message}
                            </p>
                        ) : (
                            <ul className="fi-global-search-results">
                                {results.categories.map((category, groupIndex) => {
                                    const groupHeadingId = `${id}-group-${groupIndex}`

                                    return (
                                        <li
                                            key={category.label}
                                            className="fi-global-search-result-group"
                                        >
                                            <h3
                                                id={groupHeadingId}
                                                className="fi-global-search-result-group-header"
                                            >
                                                {category.label}
                                            </h3>

                                            <ul className="fi-global-search-result-group-results">
                                                {category.results.map((result, resultIndex) => (
                                                    <li
                                                        key={`${result.url}-${resultIndex}`}
                                                        className="fi-global-search-result"
                                                    >
                                                        <a
                                                            href={result.url}
                                                            className="fi-global-search-result-link"
                                                            onClick={(event) => visit(event, result.url)}
                                                        >
                                                            <h4
                                                                id={`${groupHeadingId}-result-${resultIndex}`}
                                                                className="fi-global-search-result-heading"
                                                                {...textProps(result.title)}
                                                            />

                                                            {result.details.length > 0 && (
                                                                <dl className="fi-global-search-result-details">
                                                                    {result.details.map((detail, detailIndex) => (
                                                                        <div
                                                                            key={detailIndex}
                                                                            className="fi-global-search-result-detail"
                                                                        >
                                                                            {detail.label !== null && (
                                                                                <dt className="fi-global-search-result-detail-label">
                                                                                    {detail.label}:
                                                                                </dt>
                                                                            )}
                                                                            <dd className="fi-global-search-result-detail-value">
                                                                                {detail.value}
                                                                            </dd>
                                                                        </div>
                                                                    ))}
                                                                </dl>
                                                            )}
                                                        </a>
                                                    </li>
                                                ))}
                                            </ul>
                                        </li>
                                    )
                                })}
                            </ul>
                        ))}
                </div>
            </div>
        </div>
    )
}

