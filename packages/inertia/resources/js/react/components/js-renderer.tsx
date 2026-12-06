import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
    containerOf,
    jsFieldConfiguration,
    jsFieldRendererProps,
    mountJsRenderer,
    rendererUtilities,
    snapshot,
    type RendererDefinition,
    type RendererLifecycle,
} from '../../core/js-renderer.ts'
import type { FilamentComponentProps } from '../registry.tsx'
import { useFieldError, usePage } from '../context.tsx'
import { FieldWrapper } from './fields/field-wrapper.tsx'
import { useLiveUpdates } from './fields/live.ts'
import { Icon } from './icon.tsx'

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

        const instance = mountJsRenderer({
            element,
            renderer,
            getContext,
            getProps,
            description,
            onReady: () => setIsLoading(false),
            onFailure: () => {
                setHasError(true)
                setIsLoading(false)
            },
        })

        if (!instance) {
            return
        }

        lifecycle.current = instance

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

/** The renderer utilities (`rendererUtilities()` in the shared core) over the page's form store. */
function useRendererUtilities(
    statePath: string | null,
    containerStatePath: string,
) {
    const { store, setState, refreshSchema } = usePage()

    return () =>
        rendererUtilities({
            store,
            setState,
            refreshSchema,
            statePath,
            containerStatePath,
        })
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

    const fieldConfiguration = jsFieldConfiguration(props, Boolean(error))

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

    const { getProps, getContextProps } = jsFieldRendererProps({
        store,
        setState,
        statePath,
        getLatest: () => latest.current,
    })

    return (
        <FieldWrapper node={node}>
            <AsyncRendererHost
                renderer={props.renderer}
                getContext={(host) => ({
                    host,
                    props: getContextProps(),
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
