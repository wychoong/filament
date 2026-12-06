/**
 * `@filament/react`: the stable surface for components an application or a plugin builds itself and registers in PHP
 * (`ReactComponent::make()`). It is a module of the prebuilt bundle, mapped by the root view's import map, so a
 * component built against it uses the same React, the same Filament contexts and the same page client as the
 * built-in components. Everything not exported here is internal and can change. The types are in
 * `resources/types/filament-react.d.ts`.
 */
import {
    useCallback,
    useContext,
    useRef,
    useSyncExternalStore,
    type ReactNode,
} from 'react'
import type { ComponentMethodResponse } from '../core/http.ts'
import { resolveRelativePath } from '../core/paths.ts'
import type { ComponentNode } from '../core/types.ts'
import { FieldWrapper as BaseFieldWrapper } from './components/fields/field-wrapper.tsx'
import { useLiveUpdates } from './components/fields/live.ts'
import { EntryWrapper as BaseEntryWrapper } from './components/infolists/entries.tsx'
import { Icon } from './components/icon.tsx'
import { ChildSchema as BaseChildSchema, Schema } from './components/schema.tsx'
import { useFieldState, useModalLevel, usePage } from './context.tsx'
import FilamentPage from './pages/page.tsx'
import { NodeContext } from './registry.tsx'
import { classNames, textProps } from './utilities.tsx'

export { registerComponents, registerPages } from './registry.tsx'
export type { FilamentComponentProps } from './registry.tsx'
export type { ComponentNode } from '../core/types.ts'
export { Action, ActionGroup } from './components/actions/action.tsx'
export { Icon, Schema }

/**
 * The serialised node of the component being rendered (`type`, `key`, `statePath`, `props`, `schemas`), or the one
 * given. Throws outside a registered component when none is given.
 */
export function useNode(node?: ComponentNode | null): ComponentNode {
    const contextNode = useContext(NodeContext)
    const current = node ?? contextNode

    if (!current) {
        throw new Error(
            'useNode() needs a node: call it in a component registered with Filament, or pass the node.',
        )
    }

    return current
}

/** The node's serialised props (named after the PHP getters: `getLabel()` is `label`). */
export function useNodeProps<
    T extends Record<string, any> = Record<string, any>,
>(node?: ComponentNode | null): T {
    return useNode(node).props as T
}

function errorsAt(
    errors: Record<string, string | string[]>,
    statePath: string | null,
): string[] {
    const error = statePath ? errors[statePath] : undefined

    if (!error) {
        return []
    }

    return Array.isArray(error) ? error : [error]
}

/**
 * A field's state in the page's form store and what a field component needs around it. `setState()` writes the
 * store and, for a `live()` field, refreshes the schema as built-in fields do: debounced (`live(debounce: …)`), or
 * when `onBlur()` is called for `live(onBlur: true)`. A control without a blur of its own (a click picks the value)
 * calls `onBlur()` right after `setState()`.
 */
export function useField<T = unknown>(node?: ComponentNode | null) {
    const current = useNode(node)
    const props = current.props
    const [state, setStoreState] = useFieldState<T>(current.statePath)
    const { errors } = usePage()
    const live = useLiveUpdates(current)
    const latestState = useRef(state)
    latestState.current = state

    const setState = useCallback(
        (value: T) => {
            const previousValue = latestState.current

            setStoreState(value)
            live.onChange(previousValue)
        },
        [setStoreState, live.onChange],
    )

    const fieldErrors = errorsAt(errors, current.statePath)

    return {
        node: current,
        props,
        id: props.id as string,
        statePath: current.statePath,
        state,
        setState,
        onBlur: live.onBlur,
        errors: fieldErrors,
        error: fieldErrors[0] ?? null,
        isDisabled: Boolean(props.isDisabled),
        isRequired: Boolean(props.isRequired),
        isLive: Boolean(props.isLive),
        isLiveOnBlur: Boolean(props.isLiveOnBlur),
    }
}

/**
 * `$get()` and `$set()` over the page's form store, as Filament's `Get` and `Set` utilities: a path is relative to
 * the component's container (the parent of its state path) unless `isAbsolute` is given. `set(…, { isLive: true })`
 * refreshes the schema afterwards. The component re-renders when the store changes.
 */
export function useSchemaState(node?: ComponentNode | null) {
    const contextNode = useContext(NodeContext)
    const current = node ?? contextNode
    const { store, setState, refreshSchema } = usePage()

    useSyncExternalStore(store.subscribe, store.getState)

    const container = current?.statePath
        ? current.statePath.split('.').slice(0, -1).join('.')
        : ''

    const resolve = (path: string, isAbsolute = false): string =>
        isAbsolute || !container ? path : resolveRelativePath(path, container)

    return {
        get: <T = unknown,>(
            path: string,
            options: { isAbsolute?: boolean } = {},
        ): T => store.get(resolve(path, options.isAbsolute)) as T,
        set: (
            path: string,
            value: unknown,
            options: { isAbsolute?: boolean; isLive?: boolean } = {},
        ): void => {
            const resolvedPath = resolve(path, options.isAbsolute)
            const previousValue = store.get(resolvedPath)

            setState(resolvedPath, value)

            if (options.isLive) {
                refreshSchema(resolvedPath, previousValue)
            }
        },
    }
}

/**
 * Calls a method the component's PHP class exposes to the front end (a public method of the schema component, not
 * marked `#[Unexposed]`) through the page's `component` endpoint, with the page's form state. Inside a modal, the
 * open actions are sent and restored first.
 */
export function useComponentMethod(node?: ComponentNode | null) {
    const current = useNode(node)
    const { callComponentMethod } = usePage()
    const modalLevel = useModalLevel()

    return useCallback(
        <T = unknown,>(
            method: string,
            args: Record<string, unknown> | unknown[] = [],
            signal?: AbortSignal,
        ): Promise<ComponentMethodResponse<T>> =>
            callComponentMethod<T>(
                current.key as string,
                method,
                args,
                modalLevel,
                signal,
            ),
        [callComponentMethod, current.key, modalLevel],
    )
}

/**
 * Opens an action of the page by name (its modal), or runs it when it has none, through the page's action endpoint,
 * exactly as clicking its button does. The action must be visible and enabled for the user on the server.
 */
export function useMountAction() {
    const { mountAction } = usePage()
    const modalLevel = useModalLevel()

    return useCallback(
        (
            name: string,
            options: {
                arguments?: Record<string, unknown>
                context?: Record<string, unknown>
            } = {},
        ): void =>
            mountAction(
                {
                    name,
                    arguments: options.arguments ?? {},
                    context: options.context ?? {},
                },
                true,
                modalLevel,
            ),
        [mountAction, modalLevel],
    )
}

/**
 * The state of a custom table column's cell or infolist entry: the `state` prop the server sends for a column or
 * entry with its own `$view` (plain data: enums as their value, objects left out).
 */
export function useRecordState<T = unknown>(node?: ComponentNode | null): T {
    return useNode(node).props.state as T
}

/**
 * Filament's field wrapper (`Field::wrapEmbeddedHtml()`): the label with its required mark and slots (hints), the
 * helper text and the validation message around the field's control.
 */
export function FieldWrapper({
    node,
    children,
    ...props
}: {
    node?: ComponentNode | null
    children: ReactNode
    className?: string
    labelPrefix?: ReactNode
    labelSuffix?: ReactNode
    labelTag?: 'label' | 'div'
}) {
    return (
        <BaseFieldWrapper {...props} node={useNode(node)}>
            {children}
        </BaseFieldWrapper>
    )
}

/**
 * Filament's infolist entry wrapper (`Entry::wrapEmbeddedHtml()`): the label, the slots around it and the content,
 * linked to the entry's URL or mounting its action.
 */
export function EntryWrapper({
    node,
    children,
}: {
    node?: ComponentNode | null
    children: ReactNode | ((isInteractive: boolean) => ReactNode)
}) {
    return (
        <BaseEntryWrapper node={useNode(node)}>
            {(isInteractive) =>
                typeof children === 'function'
                    ? children(isInteractive)
                    : children
            }
        </BaseEntryWrapper>
    )
}

/** A child schema of the node (`default`, or a slot such as `footer`), rendered with Filament's grid. */
export function ChildSchema({
    node,
    name = 'default',
}: {
    node?: ComponentNode | null
    name?: string
}) {
    return <BaseChildSchema node={useNode(node)} name={name} />
}

/**
 * Filament's section card (`<x-filament::section>`): an optional header with an icon (a name the server put in the
 * page's icon map), heading, description and content after the header, and the content.
 */
export function Section({
    heading,
    description,
    icon,
    afterHeader,
    className,
    children,
}: {
    heading?: ReactNode
    description?: ReactNode
    icon?: string | null
    afterHeader?: ReactNode
    className?: string
    children?: ReactNode
}) {
    const hasHeading = heading !== undefined && heading !== null
    const hasDescription = description !== undefined && description !== null
    const hasHeader =
        hasHeading || hasDescription || Boolean(icon) || Boolean(afterHeader)

    return (
        <section
            className={classNames(
                'fi-section',
                { 'fi-section-has-header': hasHeader },
                className,
            )}
        >
            {hasHeader && (
                <header className="fi-section-header">
                    <Icon icon={icon} />

                    <div
                        className={classNames('fi-section-header-content', {
                            'fi-section-header-content-has-heading':
                                hasHeading || hasDescription,
                        })}
                    >
                        {(hasHeading || hasDescription) && (
                            <div className="fi-section-header-text-ctn">
                                {hasHeading && (
                                    <h2 className="fi-section-header-heading">
                                        {heading}
                                    </h2>
                                )}
                                {hasDescription && (
                                    <p className="fi-section-header-description">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}

                        {afterHeader && (
                            <div className="fi-section-header-after-ctn">
                                {afterHeader}
                            </div>
                        )}
                    </div>
                </header>
            )}

            {children !== undefined && children !== null && (
                <div className="fi-section-content-ctn">
                    <div className="fi-section-content">{children}</div>
                </div>
            )}
        </section>
    )
}

/**
 * A Filament page (`filament-panels::pages.page`): the panel layout, breadcrumbs, heading, subheading, header
 * actions, header and footer widgets, modals and notifications, with `children` as its content (the page's content
 * schema when there are none). A custom page component passes on the props Inertia gives it.
 */
export function Page({
    children,
    ...props
}: Record<string, any> & { children?: ReactNode }) {
    return <FilamentPage {...(props as any)}>{children}</FilamentPage>
}

/** Renders text the server serialised (plain text, or `{ html }` for an `Htmlable`). */
export function Text({
    text,
    as: Tag = 'span',
    className,
}: {
    text: string | { html: string } | null | undefined
    as?: 'span' | 'div' | 'p'
    className?: string
}) {
    return <Tag className={className} {...textProps(text as any)} />
}
