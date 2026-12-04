import type { ComponentType } from 'react'
import type { ComponentNode } from '../core/types.ts'

export type FilamentComponentProps = { node: ComponentNode }

const components = new Map<string, ComponentType<FilamentComponentProps>>()

/**
 * Registers React components by the name a PHP class gives in `getDefaultFrontendComponent()`
 * (or `$frontendComponent`). Built-in components are registered by the prebuilt bundle; a later
 * round lets applications register their own from their Vite entry.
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
