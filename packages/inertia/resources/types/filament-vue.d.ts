/**
 * Types of `@filament/vue`, the public API of Filament's Vue front end for components an application or a plugin
 * builds itself. The module is not on npm: the root view's import map points `@filament/vue` at the prebuilt bundle's
 * shared entry. Add this file to your `tsconfig.json` (`"include"` or `"files"`), next to the `vue` package.
 */
declare module '@filament/vue' {
    import type {
        Component,
        ComputedRef,
        DefineComponent,
        MaybeRefOrGetter,
    } from 'vue'

    export type Text = string | { html: string } | null

    export type SchemaNode = {
        components: ComponentNode[]
        [key: string]: unknown
    }

    export type ComponentNode = {
        type: string
        kind?: string
        key: string | null
        statePath: string | null
        visibility: unknown
        props: Record<string, any>
        schemas: Record<string, SchemaNode>
    }

    export type FilamentComponentProps = { node: ComponentNode }

    export type ComponentMethodResponse<T = unknown> =
        | { result: T; errors?: undefined }
        | { result?: undefined; errors: Record<string, string[]> }

    type NodeSource = MaybeRefOrGetter<ComponentNode | null | undefined>

    export function registerComponents(entries: Record<string, Component>): void

    export function registerPages(entries: Record<string, Component>): void

    export function useNode(node?: NodeSource): ComputedRef<ComponentNode>

    export function useNodeProps<
        T extends Record<string, any> = Record<string, any>,
    >(node?: NodeSource): ComputedRef<T>

    export type Field<T> = {
        node: ComputedRef<ComponentNode>
        props: ComputedRef<Record<string, any>>
        id: ComputedRef<string>
        statePath: ComputedRef<string | null>
        state: ComputedRef<T>
        setState: (value: T) => void
        onBlur: () => void
        errors: ComputedRef<string[]>
        error: ComputedRef<string | null>
        isDisabled: ComputedRef<boolean>
        isRequired: ComputedRef<boolean>
        isLive: ComputedRef<boolean>
        isLiveOnBlur: ComputedRef<boolean>
    }

    export function useField<T = unknown>(node?: NodeSource): Field<T>

    export function useSchemaState(node?: NodeSource): {
        get: <T = unknown>(
            path: string,
            options?: { isAbsolute?: boolean },
        ) => T
        set: (
            path: string,
            value: unknown,
            options?: { isAbsolute?: boolean; isLive?: boolean },
        ) => void
    }

    export function useComponentMethod(
        node?: NodeSource,
    ): <T = unknown>(
        method: string,
        args?: Record<string, unknown> | unknown[],
        signal?: AbortSignal,
    ) => Promise<ComponentMethodResponse<T>>

    export function useMountAction(): (
        name: string,
        options?: {
            arguments?: Record<string, unknown>
            context?: Record<string, unknown>
        },
    ) => void

    export function useRecordState<T = unknown>(
        node?: NodeSource,
    ): ComputedRef<T>

    export const FieldWrapper: DefineComponent<{
        node?: ComponentNode
        labelTag?: 'label' | 'div'
    }>
    export const EntryWrapper: DefineComponent<{ node?: ComponentNode }>
    export const Schema: DefineComponent<{
        schema: SchemaNode | null | undefined
    }>
    export const ChildSchema: DefineComponent<{
        node?: ComponentNode
        name?: string
    }>
    export const Action: DefineComponent<{
        node: ComponentNode | Record<string, any>
    }>
    export const Icon: DefineComponent<{
        icon: string | null | undefined
        size?: string | null
    }>
    export const Section: DefineComponent<{
        heading?: string | null
        description?: string | null
        icon?: string | null
    }>
    export const Page: DefineComponent<Record<string, any>>
    export const Text: DefineComponent<{ text: Text | number; tag?: string }>
}
