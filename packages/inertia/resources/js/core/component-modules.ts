/**
 * Components an application or a plugin built itself and registered in PHP (`ReactComponent::make()` /
 * `VueComponent::make()`), loaded on demand: the root view lists, for the current panel's front end, the module URL
 * of each registered view name, and the registry imports a module the first time a node or page with one of its
 * names is rendered. The module's default export is the component, or the module calls `registerComponents()` /
 * `registerPages()` itself (for several components in one file).
 *
 * Shared by the React and Vue registries, which keep their own components and wrappers.
 */

/** The element of the root view holding the view name → module URL map. */
export const COMPONENT_MODULES_ELEMENT_ID = 'filament-inertia-component-modules'

let modules: Record<string, string> | null = null

const loads = new Map<string, Promise<Record<string, unknown> | null>>()

const failed = new Set<string>()

function readModules(): Record<string, string> {
    if (modules) {
        return modules
    }

    modules = {}

    if (typeof document === 'undefined') {
        return modules
    }

    const element = document.getElementById(COMPONENT_MODULES_ELEMENT_ID)

    if (!element?.textContent) {
        return modules
    }

    try {
        modules = JSON.parse(element.textContent) ?? {}
    } catch (error) {
        console.error(
            'The Filament component module map could not be read.',
            error,
        )
    }

    return modules!
}

/** Replaces the view name → module URL map (the root view's, by default). For tests. */
export function setComponentModules(map: Record<string, string> | null): void {
    modules = map
    loads.clear()
    failed.clear()
}

/** The URL of the module registered for a view name, or `null` when none is. */
export function componentModuleUrl(name: string): string | null {
    return readModules()[name] ?? null
}

/** Whether loading the module registered for a view name failed, or the module did not provide the view. */
export function hasComponentModuleFailed(name: string): boolean {
    return failed.has(name)
}

/** The view names registered with the same module URL. */
function namesOf(url: string): string[] {
    return Object.entries(readModules())
        .filter(([, moduleUrl]) => moduleUrl === url)
        .map(([name]) => name)
}

export type ModuleImporter = (url: string) => Promise<Record<string, unknown>>

const defaultImporter: ModuleImporter = (url) => import(/* @vite-ignore */ url)

let importer: ModuleImporter = defaultImporter

/** Replaces how modules are imported. For tests. */
export function setModuleImporter(nextImporter: ModuleImporter | null): void {
    importer = nextImporter ?? defaultImporter
}

/**
 * Loads the module registered for a view name, once per URL. Afterwards every name registered with that URL is
 * either provided (the module registered it, or its default export is registered under it with `register()`) or
 * marked as failed, with a console error naming the URL. Resolves with whether the requested name is now provided.
 */
export function loadComponentModule(
    name: string,
    isProvided: (name: string) => boolean,
    register: (name: string, component: unknown) => void,
): Promise<boolean> {
    if (isProvided(name)) {
        return Promise.resolve(true)
    }

    const url = componentModuleUrl(name)

    if (!url || failed.has(name)) {
        return Promise.resolve(false)
    }

    let load = loads.get(url)

    if (!load) {
        load = importer(url).then(
            (module) => {
                for (const moduleName of namesOf(url)) {
                    if (isProvided(moduleName)) {
                        continue
                    }

                    if (module?.default) {
                        register(moduleName, module.default)

                        continue
                    }

                    failed.add(moduleName)

                    console.error(
                        `[${moduleName}] was not provided by its module ${url}: it has no default export and did not register the name with registerComponents() or registerPages().`,
                    )
                }

                return module
            },
            (error) => {
                for (const moduleName of namesOf(url)) {
                    failed.add(moduleName)
                }

                console.error(
                    `The module of [${name}] could not be loaded from ${url}.`,
                    error,
                )

                return null
            },
        )

        loads.set(url, load)
    }

    return load.then(() => isProvided(name))
}
