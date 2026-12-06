import {
    createContext,
    createElement,
    useEffect,
    useReducer,
    type ComponentType,
} from 'react'
import {
    componentModuleUrl,
    hasComponentModuleFailed,
    loadComponentModule,
} from '../core/component-modules.ts'
import type { ComponentNode } from '../core/types.ts'
import { MissingView } from './components/missing.tsx'

export type FilamentComponentProps = { node: ComponentNode }

/** The node an application component is rendered for, read by `useNode()`, `useField()` and the other hooks. */
export const NodeContext = createContext<ComponentNode | null>(null)

const components = new Map<string, ComponentType<any>>()

const pages = new Map<string, ComponentType<any>>()

const builtInComponents = new Set<string>()

const builtInPages = new Set<string>()

const lazyComponents = new Map<string, ComponentType<any>>()

/**
 * Registers the prebuilt bundle's components. Their names cannot be registered again by applications.
 *
 * @internal
 */
export function registerBuiltInComponents(
    entries: Record<string, ComponentType<FilamentComponentProps>>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        components.set(name, component)
        builtInComponents.add(name)
    }
}

/** @internal */
export function registerBuiltInPages(
    entries: Record<string, ComponentType<any>>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        pages.set(name, component)
        builtInPages.add(name)
    }
}

/**
 * The component an application registered, rendered inside the node's context, so its hooks know the node.
 */
function withNodeContext(
    Component: ComponentType<any>,
): ComponentType<FilamentComponentProps> {
    function FilamentRegisteredComponent(props: FilamentComponentProps) {
        return (
            <NodeContext.Provider value={props.node ?? null}>
                {createElement(Component, props)}
            </NodeContext.Provider>
        )
    }

    FilamentRegisteredComponent.displayName = `Filament(${Component.displayName ?? Component.name ?? 'Component'})`

    return FilamentRegisteredComponent
}

/**
 * Registers React components by view name: the name the PHP class uses for Blade (`$view`, or the name its
 * embedded HTML is overridden with). A built-in name cannot be replaced (give your class its own `$view`
 * instead): registering one logs an error and is ignored.
 */
export function registerComponents(
    entries: Record<string, ComponentType<any>>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        if (builtInComponents.has(name)) {
            console.error(
                `[${name}] is a built-in Filament component and cannot be replaced. Give your class its own $view and register the component under that name.`,
            )

            continue
        }

        components.set(name, withNodeContext(component))
    }
}

/**
 * Registers Inertia page components by the `$view` of the page class. Built-in page names cannot be replaced.
 */
export function registerPages(
    entries: Record<string, ComponentType<any>>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        if (builtInPages.has(name)) {
            console.error(
                `[${name}] is a built-in Filament page and cannot be replaced. Give your page class its own $view and register the page under that name.`,
            )

            continue
        }

        pages.set(name, component)
    }
}

function isProvided(name: string): boolean {
    return components.has(name) || pages.has(name)
}

/** A module's default export is the component or page for each of its names it did not register itself. */
function registerDefault(name: string, component: unknown): void {
    registerComponents({ [name]: component as ComponentType<any> })
    registerPages({ [name]: component as ComponentType<any> })
}

function loadModule(name: string): Promise<boolean> {
    return loadComponentModule(name, isProvided, registerDefault)
}

/**
 * Filament's loading placeholder (`HasLoadingPlaceholder`'s `fi-async-component` markup), shown while a component's
 * module loads.
 */
function LoadingComponent() {
    return (
        <div className="fi-async-component" data-loading="true">
            <div
                role="status"
                aria-live="polite"
                aria-busy="true"
                className="fi-async-component-loading"
            >
                <div
                    aria-hidden="true"
                    className="fi-loading-placeholder-content"
                />
            </div>
        </div>
    )
}

/**
 * A component whose module is registered in PHP but not loaded yet: it shows the loading placeholder, loads the
 * module, then renders the component, or the "not available" placeholder if the module failed or did not provide it.
 */
function lazyComponent(name: string): ComponentType<any> {
    let Lazy = lazyComponents.get(name)

    if (Lazy) {
        return Lazy
    }

    Lazy = function FilamentLazyComponent(props: Record<string, any>) {
        const [, rerender] = useReducer((count: number) => count + 1, 0)

        useEffect(() => {
            let isMounted = true

            loadModule(name).finally(() => {
                if (isMounted) {
                    rerender()
                }
            })

            return () => {
                isMounted = false
            }
        }, [])

        const Component = components.get(name)

        if (Component) {
            return createElement(Component, props)
        }

        if (hasComponentModuleFailed(name)) {
            return <MissingView view={name} />
        }

        return <LoadingComponent />
    }

    lazyComponents.set(name, Lazy)

    return Lazy
}

/**
 * The component registered for a view name; for a name registered in PHP whose module is not loaded yet, a component
 * that loads it; otherwise `null`.
 */
export function resolveComponent(
    name: string,
): ComponentType<FilamentComponentProps> | null {
    // Once a lazy component was handed out for a name, it stays its component, so loading the module does not
    // remount what was rendered.
    const component = lazyComponents.get(name) ?? components.get(name)

    if (component) {
        return component
    }

    if (componentModuleUrl(name) && !hasComponentModuleFailed(name)) {
        return lazyComponent(name)
    }

    return null
}

export function resolvePage(name: string): ComponentType<any> | null {
    return pages.get(name) ?? null
}

/**
 * The page component for a page view: the registered one, or, when a module is registered for the name in PHP, a
 * promise of it once the module is loaded (`null` if it failed), which Inertia waits for before rendering.
 */
export function resolvePageAsync(
    name: string,
): ComponentType<any> | Promise<ComponentType<any> | null> | null {
    const page = pages.get(name)

    if (page) {
        return page
    }

    if (!componentModuleUrl(name)) {
        return null
    }

    return loadModule(name).then(() => pages.get(name) ?? null)
}
