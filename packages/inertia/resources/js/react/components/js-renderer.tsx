import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import createJsRenderer, {
    snapshot,
} from '../../../../../support/resources/js/js-renderer.js'
import { resolveRelativePath } from '../../core/paths.ts'
import type { FilamentComponentProps } from '../registry.tsx'
import { useFieldError, usePage } from '../context.tsx'
import { FieldWrapper } from './fields/field-wrapper.tsx'
import { useLiveUpdates } from './fields/inputs.tsx'
import { Icon } from './icon.tsx'

type RendererDefinition = { code: string } | { url: string } | null

type RendererLifecycle = ReturnType<typeof createJsRenderer>

/**
 * A renderer given as `RawJs` in PHP is developer-authored code, evaluated as the Blade view inlines it
 * into `x-data`. A module URL is imported by `createJsRenderer()` relative to the document.
 */
function resolveRenderer(definition: RendererDefinition): unknown {
    if (!definition) {
        return null
    }

    if ('url' in definition) {
        return definition.url
    }

    return new Function(`return (${definition.code})`)()
}

/**
 * The parent of a state path, which `$get()` and `$set()` resolve relative paths from.
 */
function containerOf(statePath: string | null): string {
    return statePath ? statePath.split('.').slice(0, -1).join('.') : ''
}

/**
 * Mounts a JS renderer into a host element through the shared `createJsRenderer()` contract, inside the
 * `fi-async-component` markup of `HasLoadingPlaceholder`. The renderer is mounted once; later props
 * reach it through `update()`.
 */
function AsyncRendererHost({
    renderer,
    getContext,
    getProps,
    version,
    contentClassName,
    loadingLabel,
    errorLabel,
    errorIcon,
    errorClassName,
    description,
}: {
    renderer: RendererDefinition
    getContext: (host: HTMLElement) => Record<string, unknown>
    getProps: () => unknown
    version: string
    contentClassName?: string
    loadingLabel: string
    errorLabel: string
    errorIcon?: string | null
    errorClassName?: string
    description: string
}) {
    const host = useRef<HTMLDivElement>(null)
    const lifecycle = useRef<RendererLifecycle | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [hasError, setHasError] = useState(false)
    const rendererKey = JSON.stringify(renderer)

    useEffect(() => {
        const element = host.current

        if (!element) {
            return
        }

        setIsLoading(true)
        setHasError(false)

        let resolved: unknown

        try {
            resolved = resolveRenderer(renderer)
        } catch (error) {
            console.error(`${description} import failed:`, error)
            setHasError(true)
            setIsLoading(false)

            return
        }

        const instance = createJsRenderer({
            renderer: resolved,
            getBaseUrl: () => element.ownerDocument.baseURI,
            getContext: () => getContext(element),
            getProps,
            onError: (phase: string, error: unknown) =>
                console.error(`${description} ${phase} failed:`, error),
            onReady: () => setIsLoading(false),
            onFailure: () => {
                element.replaceChildren()
                setHasError(true)
                setIsLoading(false)
            },
        })

        lifecycle.current = instance
        instance.init()

        return () => {
            lifecycle.current = null
            instance.destroy()
        }
        // The renderer is remounted only when its definition changes, as the Blade view keys it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rendererKey])

    useEffect(() => {
        lifecycle.current?.update()
    }, [version])

    return (
        <div className="fi-async-component" data-loading={String(isLoading)}>
            {isLoading && (
                <div
                    role="status"
                    aria-live="polite"
                    aria-busy="true"
                    className="fi-async-component-loading"
                >
                    <span className="fi-sr-only">{loadingLabel}</span>
                    <div
                        aria-hidden="true"
                        className="fi-loading-placeholder-content"
                    />
                </div>
            )}

            <div
                className={['fi-async-component-content', contentClassName]
                    .filter(Boolean)
                    .join(' ')}
                inert={isLoading || undefined}
                aria-hidden={isLoading || undefined}
            >
                <div ref={host} />

                {hasError && (
                    <p
                        role="alert"
                        className={[errorClassName, 'fi-async-component-error']
                            .filter(Boolean)
                            .join(' ')}
                    >
                        <Icon icon={errorIcon} size="sm" />
                        <span>{errorLabel}</span>
                    </p>
                )}
            </div>
        </div>
    )
}

/**
 * The utilities a renderer gets in its context: `$get()`, `$set()`, `$state` and `$statePath`, read from
 * and written to the page's form store. `$set(path, value, isAbsolute, isLive)` refreshes the schema
 * when `isLive` is true, as `$wire.$set(..., true)` does in Livewire.
 */
function useRendererUtilities(
    statePath: string | null,
    containerStatePath: string,
) {
    const { store, setState, refreshSchema } = usePage()

    return () => {
        const resolve = (path: string, isAbsolute?: boolean) =>
            isAbsolute ? path : resolveRelativePath(path, containerStatePath)

        return {
            $get: (path: string, isAbsolute?: boolean) =>
                snapshot(store.get(resolve(path, isAbsolute)) ?? null),
            $set: (
                path: string,
                value: unknown,
                isAbsolute?: boolean,
                isLive = false,
            ) => {
                const resolvedPath = resolve(path, isAbsolute)
                const previousValue = store.get(resolvedPath)

                setState(resolvedPath, value)

                if (isLive) {
                    refreshSchema(resolvedPath, previousValue)
                }
            },
            $statePath: statePath,
            get $state() {
                return statePath ? snapshot(store.get(statePath) ?? null) : null
            },
        }
    }
}

/**
 * `Filament\Schemas\Components\JsComponent`: a schema component whose content a JS renderer draws.
 */
export function JsComponent({ node }: FilamentComponentProps) {
    const props = node.props
    const configuration = props.rendererConfiguration ?? {}
    const getUtilities = useRendererUtilities(
        node.statePath,
        node.statePath ?? '',
    )
    const latest = useRef({ id: props.id, configuration })
    latest.current = { id: props.id, configuration }

    const getProps = () => ({
        id: latest.current.id,
        configuration: snapshot(latest.current.configuration),
    })

    return (
        <AsyncRendererHost
            renderer={props.renderer}
            getContext={(host) => ({
                host,
                props: getProps(),
                utilities: getUtilities(),
            })}
            getProps={getProps}
            version={JSON.stringify(configuration)}
            contentClassName={props.extraAttributes?.class ?? undefined}
            loadingLabel={props.loadingLabel}
            errorLabel={props.errorLabel}
            errorIcon={props.errorIcon}
            description="JS schema component"
        />
    )
}

/**
 * `Filament\Forms\Components\JsField`: a field whose input a JS renderer draws. The renderer's
 * `onChange()` writes the field's state to the store; a live field then refreshes the schema, debounced
 * or on blur, as other live fields do.
 */
export function JsField({ node }: FilamentComponentProps) {
    const props = node.props
    const { store, setState } = usePage()
    const statePath = node.statePath
    const value = useSyncExternalStore(store.subscribe, () =>
        statePath ? store.get(statePath) : undefined,
    )
    const error = useFieldError(statePath)
    const live = useLiveUpdates(node)
    const getUtilities = useRendererUtilities(statePath, containerOf(statePath))

    const fieldConfiguration = {
        id: props.id,
        ariaDescribedBy: props.ariaDescribedBy,
        isDisabled: Boolean(props.isDisabled),
        isReadOnly: Boolean(props.isReadOnly),
        isRequired: Boolean(props.isRequired),
        isInvalid: Boolean(error),
        isLive: Boolean(props.isLive),
        isLiveOnBlur: Boolean(props.isLiveOnBlur),
    }

    const latest = useRef({
        fieldConfiguration,
        configuration: props.rendererConfiguration ?? {},
        live,
    })
    latest.current = {
        fieldConfiguration,
        configuration: props.rendererConfiguration ?? {},
        live,
    }

    const callbacks = {
        onChange: (nextValue: unknown) => {
            const { fieldConfiguration } = latest.current

            if (
                !statePath ||
                fieldConfiguration.isDisabled ||
                fieldConfiguration.isReadOnly
            ) {
                return
            }

            const previousValue = store.get(statePath)

            if (JSON.stringify(nextValue) === JSON.stringify(previousValue)) {
                return
            }

            setState(statePath, snapshot(nextValue))
            latest.current.live.onChange(previousValue)
        },
        onBlur: () => latest.current.live.onBlur(),
    }

    const getProps = () => {
        const currentValue = statePath ? store.get(statePath) : undefined

        if (currentValue === undefined) {
            return undefined
        }

        return {
            ...latest.current.fieldConfiguration,
            value: snapshot(currentValue),
            configuration: snapshot(latest.current.configuration),
            ...callbacks,
        }
    }

    return (
        <FieldWrapper node={node}>
            <AsyncRendererHost
                renderer={props.renderer}
                getContext={(host) => ({
                    host,
                    props: getProps() ?? {
                        ...fieldConfiguration,
                        value: null,
                        configuration: snapshot(
                            props.rendererConfiguration ?? {},
                        ),
                        ...callbacks,
                    },
                    utilities: getUtilities(),
                })}
                getProps={getProps}
                version={JSON.stringify([
                    value ?? null,
                    props.rendererConfiguration ?? {},
                    fieldConfiguration,
                ])}
                loadingLabel={props.loadingLabel}
                errorLabel={props.errorLabel}
                errorIcon={props.errorIcon}
                errorClassName="fi-fo-field-wrp-error-message"
                description="JS field"
            />
        </FieldWrapper>
    )
}

export const jsRendererComponents = {
    'Filament\\Schemas\\Components\\JsComponent': JsComponent,
    'Filament\\Forms\\Components\\JsField': JsField,
}
