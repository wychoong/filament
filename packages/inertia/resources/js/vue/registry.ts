import {
    defineComponent,
    h,
    markRaw,
    onMounted,
    provide,
    shallowRef,
    type Component,
    type InjectionKey,
    type PropType,
} from 'vue'
import {
    componentModuleUrl,
    hasComponentModuleFailed,
    loadComponentModule,
} from '../core/component-modules.ts'
import type { ComponentNode } from '../core/types.ts'
import MissingView from './components/MissingView.vue'

/** The props every registered component receives: its serialised node. */
export type FilamentComponentProps = { node: ComponentNode }

/** The node an application component is rendered for (a getter), read by `useNode()`, `useField()` and the rest. */
export const NODE: InjectionKey<() => ComponentNode | null> =
    Symbol('filament-node')

const components = new Map<string, Component>()

const pages = new Map<string, Component>()

const builtInComponents = new Set<string>()

const builtInPages = new Set<string>()

const lazyComponents = new Map<string, Component>()

/**
 * Registers the prebuilt bundle's components. Their names cannot be registered again by applications.
 *
 * @internal
 */
export function registerBuiltInComponents(
    entries: Record<string, Component>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        components.set(name, component)
        builtInComponents.add(name)
    }
}

/** @internal */
export function registerBuiltInPages(entries: Record<string, Component>): void {
    for (const [name, component] of Object.entries(entries)) {
        pages.set(name, component)
        builtInPages.add(name)
    }
}

/**
 * The component an application registered, rendered with the node provided to it, so its composables know the node.
 * Every other prop and the slots are passed on.
 */
function withNode(component: Component): Component {
    return markRaw(
        defineComponent({
            name: 'FilamentRegisteredComponent',
            inheritAttrs: false,
            props: {
                node: {
                    type: Object as PropType<ComponentNode>,
                    default: null,
                },
            },
            setup(props, { attrs, slots }) {
                provide(NODE, () => props.node)

                return () => h(component, { ...attrs, node: props.node }, slots)
            },
        }),
    )
}

/**
 * Registers Vue components by view name: the name the PHP class uses for Blade (`$view`, or the name its embedded
 * HTML is overridden with), exactly as the React registry does. A built-in name cannot be replaced (give your class
 * its own `$view` instead): registering one logs an error and is ignored.
 */
export function registerComponents(entries: Record<string, Component>): void {
    for (const [name, component] of Object.entries(entries)) {
        if (builtInComponents.has(name)) {
            console.error(
                `[${name}] is a built-in Filament component and cannot be replaced. Give your class its own $view and register the component under that name.`,
            )

            continue
        }

        components.set(name, withNode(component))
    }
}

/**
 * Registers Inertia page components by the `$view` of the page class. Built-in page names cannot be replaced.
 */
export function registerPages(entries: Record<string, Component>): void {
    for (const [name, component] of Object.entries(entries)) {
        if (builtInPages.has(name)) {
            console.error(
                `[${name}] is a built-in Filament page and cannot be replaced. Give your page class its own $view and register the page under that name.`,
            )

            continue
        }

        pages.set(name, markRaw(component as object) as Component)
    }
}

function isProvided(name: string): boolean {
    return components.has(name) || pages.has(name)
}

/** A module's default export is the component or page for each of its names it did not register itself. */
function registerDefault(name: string, component: unknown): void {
    registerComponents({ [name]: component as Component })
    registerPages({ [name]: component as Component })
}

function loadModule(name: string): Promise<boolean> {
    return loadComponentModule(name, isProvided, registerDefault)
}

/**
 * A component whose module is registered in PHP but not loaded yet: Filament's loading placeholder
 * (`HasLoadingPlaceholder`'s `fi-async-component` markup) while the module loads, then the component, or the "not
 * available" placeholder if the module failed or did not provide it. Props and slots are passed on.
 */
function lazyComponent(name: string): Component {
    let lazy = lazyComponents.get(name)

    if (lazy) {
        return lazy
    }

    lazy = markRaw(
        defineComponent({
            name: 'FilamentLazyComponent',
            inheritAttrs: false,
            setup(_, { attrs, slots }) {
                const loaded = shallowRef<Component | null>(
                    components.get(name) ?? null,
                )
                const hasFailed = shallowRef(false)

                onMounted(() => {
                    loadModule(name).finally(() => {
                        loaded.value = components.get(name) ?? null
                        hasFailed.value = hasComponentModuleFailed(name)
                    })
                })

                return () => {
                    if (loaded.value) {
                        return h(loaded.value, attrs, slots)
                    }

                    if (hasFailed.value) {
                        return h(MissingView, { view: name })
                    }

                    return h(
                        'div',
                        { class: 'fi-async-component', 'data-loading': 'true' },
                        [
                            h(
                                'div',
                                {
                                    role: 'status',
                                    'aria-live': 'polite',
                                    'aria-busy': 'true',
                                    class: 'fi-async-component-loading',
                                },
                                [
                                    h('div', {
                                        'aria-hidden': 'true',
                                        class: 'fi-loading-placeholder-content',
                                    }),
                                ],
                            ),
                        ],
                    )
                }
            },
        }),
    )

    lazyComponents.set(name, lazy)

    return lazy
}

/**
 * The component registered for a view name; for a name registered in PHP whose module is not loaded yet, a component
 * that loads it; otherwise `null`.
 */
export function resolveComponent(name: string): Component | null {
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

export function resolvePage(name: string): Component | null {
    return pages.get(name) ?? null
}

/**
 * The page component for a page view: the registered one, or, when a module is registered for the name in PHP, a
 * promise of it once the module is loaded (`null` if it failed), which Inertia waits for before rendering.
 */
export function resolvePageAsync(
    name: string,
): Component | Promise<Component | null> | null {
    const page = pages.get(name)

    if (page) {
        return page
    }

    if (!componentModuleUrl(name)) {
        return null
    }

    return loadModule(name).then(() => pages.get(name) ?? null)
}
