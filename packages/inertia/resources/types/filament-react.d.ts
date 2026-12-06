/**
 * Types of `@filament/react`, the public API of Filament's React front end for components an application or a plugin
 * builds itself. The module is not on npm: the root view's import map points `@filament/react` at the prebuilt
 * bundle's shared entry. Add this file to your `tsconfig.json` (`"include"` or `"files"`), next to `@types/react`.
 */
declare module '@filament/react' {
    import type { ComponentType, ReactNode } from 'react'

    /** Text the server serialised: plain text, or `{ html }` for an `Htmlable`. */
    export type Text = string | { html: string } | null

    /** A serialised schema (the `fi-sc` grid and its components). */
    export type SchemaNode = {
        components: ComponentNode[]
        [key: string]: unknown
    }

    /** A serialised component: its view name (`type`), keys, client-side visibility, props and child schemas. */
    export type ComponentNode = {
        type: string
        kind?: string
        key: string | null
        statePath: string | null
        visibility: unknown
        props: Record<string, any>
        schemas: Record<string, SchemaNode>
    }

    /** The props every registered component receives. A table column's component also gets `column` and `cell`. */
    export type FilamentComponentProps = { node: ComponentNode }

    export type ComponentMethodResponse<T = unknown> =
        | { result: T; errors?: undefined }
        | { result?: undefined; errors: Record<string, string[]> }

    /** Registers components by view name (the `$view` of their PHP classes). Built-in names cannot be replaced. */
    export function registerComponents(
        entries: Record<string, ComponentType<any>>,
    ): void

    /** Registers page components by the `$view` of their page classes. Built-in names cannot be replaced. */
    export function registerPages(
        entries: Record<string, ComponentType<any>>,
    ): void

    /** The node of the component being rendered, or the one given. */
    export function useNode(node?: ComponentNode | null): ComponentNode

    /** The node's serialised props, named after the PHP getters (`getLabel()` is `label`). */
    export function useNodeProps<
        T extends Record<string, any> = Record<string, any>,
    >(node?: ComponentNode | null): T

    export type Field<T> = {
        node: ComponentNode
        props: Record<string, any>
        id: string
        statePath: string | null
        state: T
        /** Writes the form store; a `live()` field refreshes the schema (debounced, or on `onBlur()` with `onBlur: true`). */
        setState: (value: T) => void
        onBlur: () => void
        errors: string[]
        error: string | null
        isDisabled: boolean
        isRequired: boolean
        isLive: boolean
        isLiveOnBlur: boolean
    }

    /** A field's state in the page's form store, its errors and flags, with `live()` handled as built-in fields do. */
    export function useField<T = unknown>(node?: ComponentNode | null): Field<T>

    /** `$get()` / `$set()` over the form store, relative to the component's container unless `isAbsolute`. */
    export function useSchemaState(node?: ComponentNode | null): {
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

    /** Calls a public method of the component's PHP class through the page's `component` endpoint. */
    export function useComponentMethod(
        node?: ComponentNode | null,
    ): <T = unknown>(
        method: string,
        args?: Record<string, unknown> | unknown[],
        signal?: AbortSignal,
    ) => Promise<ComponentMethodResponse<T>>

    /** Opens a page action by name (its modal), or runs it when it has none, as clicking its button does. */
    export function useMountAction(): (
        name: string,
        options?: {
            arguments?: Record<string, unknown>
            context?: Record<string, unknown>
        },
    ) => void

    /** The `state` of a custom column's cell or a custom entry. */
    export function useRecordState<T = unknown>(node?: ComponentNode | null): T

    /** Filament's field wrapper: label, required mark, hints, helper text and validation message. */
    export function FieldWrapper(props: {
        node?: ComponentNode | null
        children: ReactNode
        className?: string
        labelPrefix?: ReactNode
        labelSuffix?: ReactNode
        labelTag?: 'label' | 'div'
    }): ReactNode

    /** Filament's infolist entry wrapper: label, slots and content linked to the entry's URL or action. */
    export function EntryWrapper(props: {
        node?: ComponentNode | null
        children: ReactNode | ((isInteractive: boolean) => ReactNode)
    }): ReactNode

    /** A serialised schema, with Filament's grid. */
    export function Schema(props: {
        schema: SchemaNode | null | undefined
        className?: string
    }): ReactNode

    /** A child schema of the node (`default`, or a slot such as `footer`). */
    export function ChildSchema(props: {
        node?: ComponentNode | null
        name?: string
    }): ReactNode

    /** A serialised action (button, link, icon button or badge view; a group as a dropdown) with its click behaviour. */
    export function Action(props: {
        node: ComponentNode | Record<string, any>
    }): ReactNode

    export function ActionGroup(props: { node: Record<string, any> }): ReactNode

    /** An icon the server put in the page's icon map (`Frontend::icon()` in PHP returns its name). */
    export function Icon(props: {
        icon: string | null | undefined
        size?: string | null
        className?: string | null
        style?: string | null
    }): ReactNode

    /** Filament's section card. */
    export function Section(props: {
        heading?: ReactNode
        description?: ReactNode
        icon?: string | null
        afterHeader?: ReactNode
        className?: string
        children?: ReactNode
    }): ReactNode

    /** A Filament page (layout, header, header actions, widgets, modals, notifications) with `children` as content. */
    export function Page(
        props: Record<string, any> & { children?: ReactNode },
    ): ReactNode

    /** Serialised text (plain, or HTML from an `Htmlable`). */
    export function Text(props: {
        text: Text | undefined
        as?: 'span' | 'div' | 'p'
        className?: string
    }): ReactNode
}
