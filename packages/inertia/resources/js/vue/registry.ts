import type { Component } from 'vue'
import type { ComponentNode } from '../core/types.ts'

/** The props every registered component receives: its serialised node. */
export type FilamentComponentProps = { node: ComponentNode }

const components = new Map<string, Component>()

const pages = new Map<string, Component>()

/**
 * Registers Vue components by view name: the name the PHP class uses for Blade (`$view`, or the name its embedded
 * HTML is overridden with), exactly as the React registry does. Built-in components are registered by the prebuilt
 * bundle under Filament's view names; applications register their own under the `$view` their classes declare.
 */
export function registerComponents(entries: Record<string, Component>): void {
    for (const [name, component] of Object.entries(entries)) {
        components.set(name, component)
    }
}

export function resolveComponent(name: string): Component | null {
    return components.get(name) ?? null
}

/**
 * Registers Inertia page components by the `$view` of the page class.
 */
export function registerPages(entries: Record<string, Component>): void {
    for (const [name, component] of Object.entries(entries)) {
        pages.set(name, component)
    }
}

export function resolvePage(name: string): Component | null {
    return pages.get(name) ?? null
}
