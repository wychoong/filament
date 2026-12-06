import createJsRenderer, {
    snapshot,
} from '../../../../support/resources/js/js-renderer.js'
import type { FormStore } from './form-store.ts'
import { resolveRelativePath } from './paths.ts'

export { snapshot }

export type RendererDefinition = { code: string } | { url: string } | null

export type RendererLifecycle = ReturnType<typeof createJsRenderer>

/**
 * A renderer given as `RawJs` in PHP is developer-authored code, evaluated as the Blade view inlines it into
 * `x-data`. A module URL is imported by `createJsRenderer()` relative to the document.
 */
export function resolveRenderer(definition: RendererDefinition): unknown {
    if (!definition) {
        return null
    }

    if ('url' in definition) {
        return definition.url
    }

    return new Function(`return (${definition.code})`)()
}

/** The parent of a state path, which `$get()` and `$set()` resolve relative paths from. */
export function containerOf(statePath: string | null): string {
    return statePath ? statePath.split('.').slice(0, -1).join('.') : ''
}

/**
 * Mounts a JS renderer into a host element through the shared `createJsRenderer()` contract (`init()` now; later
 * props reach it through `update()`), reporting loading and failure, as `HasLoadingPlaceholder`'s markup shows them.
 * Answers the lifecycle, or `null` when the renderer could not be resolved.
 */
export function mountJsRenderer({
    element,
    renderer,
    getContext,
    getProps,
    description,
    onReady,
    onFailure,
}: {
    element: HTMLElement
    renderer: RendererDefinition
    getContext: (host: HTMLElement) => Record<string, unknown>
    getProps: () => unknown
    description: string
    onReady: () => void
    onFailure: () => void
}): RendererLifecycle | null {
    let resolved: unknown

    try {
        resolved = resolveRenderer(renderer)
    } catch (error) {
        console.error(`${description} import failed:`, error)
        onFailure()

        return null
    }

    const instance = createJsRenderer({
        renderer: resolved,
        getBaseUrl: () => element.ownerDocument.baseURI,
        getContext: () => getContext(element),
        getProps,
        onError: (phase: string, error: unknown) =>
            console.error(`${description} ${phase} failed:`, error),
        onReady,
        onFailure: () => {
            element.replaceChildren()
            onFailure()
        },
    })

    instance.init()

    return instance
}

/**
 * The utilities a renderer gets in its context: `$get()`, `$set()`, `$state` and `$statePath`, read from and written
 * to the page's form store. `$set(path, value, isAbsolute, isLive)` refreshes the schema when `isLive` is true, as
 * `$wire.$set(..., true)` does in Livewire.
 */
export function rendererUtilities({
    store,
    setState,
    refreshSchema,
    statePath,
    containerStatePath,
}: {
    store: FormStore
    setState: (statePath: string, value: unknown) => void
    refreshSchema: (statePath: string, oldValue: unknown) => void
    statePath: string | null
    containerStatePath: string
}) {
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

export type JsFieldConfiguration = {
    id: string
    ariaDescribedBy: string | null
    isDisabled: boolean
    isReadOnly: boolean
    isRequired: boolean
    isInvalid: boolean
    isLive: boolean
    isLiveOnBlur: boolean
}

/** A JS field's configuration for its renderer, from its props and whether it has an error. */
export function jsFieldConfiguration(
    props: Record<string, any>,
    hasError: boolean,
): JsFieldConfiguration {
    return {
        id: props.id,
        ariaDescribedBy: props.ariaDescribedBy,
        isDisabled: Boolean(props.isDisabled),
        isReadOnly: Boolean(props.isReadOnly),
        isRequired: Boolean(props.isRequired),
        isInvalid: hasError,
        isLive: Boolean(props.isLive),
        isLiveOnBlur: Boolean(props.isLiveOnBlur),
    }
}

/**
 * A JS field's renderer props: its configuration, value and callbacks. The renderer's `onChange()` writes the field's
 * state to the store (unless disabled, read-only or unchanged), and a live field then refreshes the schema, debounced
 * or on blur, as other live fields do. `getProps()` is `undefined` until the state exists.
 */
export function jsFieldRendererProps({
    store,
    setState,
    statePath,
    getLatest,
}: {
    store: FormStore
    setState: (statePath: string, value: unknown) => void
    statePath: string | null
    getLatest: () => {
        fieldConfiguration: JsFieldConfiguration
        configuration: unknown
        live: { onChange: (oldValue: unknown) => void; onBlur: () => void }
    }
}) {
    const callbacks = {
        onChange: (nextValue: unknown) => {
            const { fieldConfiguration, live } = getLatest()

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
            live.onChange(previousValue)
        },
        onBlur: () => getLatest().live.onBlur(),
    }

    const getProps = () => {
        const currentValue = statePath ? store.get(statePath) : undefined

        if (currentValue === undefined) {
            return undefined
        }

        const latest = getLatest()

        return {
            ...latest.fieldConfiguration,
            value: snapshot(currentValue),
            configuration: snapshot(latest.configuration),
            ...callbacks,
        }
    }

    return {
        getProps,
        /** The props of the renderer's context when it is mounted (`getProps()`, or a `null` value before the state). */
        getContextProps: () =>
            getProps() ?? {
                ...getLatest().fieldConfiguration,
                value: null,
                configuration: snapshot(getLatest().configuration),
                ...callbacks,
            },
    }
}
