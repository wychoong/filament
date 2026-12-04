import type { ComponentType } from 'react'
import type { ComponentNode } from '../core/types.ts'

export type FilamentComponentProps = { node: ComponentNode }

const components = new Map<string, ComponentType<FilamentComponentProps>>()

const pages = new Map<string, ComponentType<any>>()

/**
 * Registers React components by view name: the name the PHP class uses for Blade (`$view`, or the
 * name its embedded HTML is overridden with). Built-in components are registered by the prebuilt
 * bundle under Filament's view names; a later round lets applications register their own from their
 * Vite entry, under the `$view` their classes already declare.
 */
export function registerComponents(
    entries: Record<string, ComponentType<FilamentComponentProps>>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        components.set(name, component)
    }
}

export function resolveComponent(
    name: string,
): ComponentType<FilamentComponentProps> | null {
    return components.get(name) ?? null
}

/**
 * Registers Inertia page components by the `$view` of the page class.
 */
export function registerPages(
    entries: Record<string, ComponentType<any>>,
): void {
    for (const [name, component] of Object.entries(entries)) {
        pages.set(name, component)
    }
}

export function resolvePage(name: string): ComponentType<any> | null {
    return pages.get(name) ?? null
}
