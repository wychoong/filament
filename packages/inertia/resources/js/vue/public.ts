/**
 * `@filament/vue`: the stable surface for components an application or a plugin builds itself and registers in PHP
 * (`VueComponent::make()`). It is a module of the prebuilt bundle, mapped by the root view's import map, so a component
 * built against it uses the same Vue, the same Filament injections and the same page client as the built-in
 * components. It mirrors `@filament/react` (composables for hooks, slots for children). Everything not exported here
 * is internal and can change. The types are in `resources/types/filament-vue.d.ts`.
 */
import {
    computed,
    defineComponent,
    h,
    inject,
    onBeforeUnmount,
    toValue,
    type ComputedRef,
    type MaybeRefOrGetter,
    type PropType,
} from 'vue'
import { createLiveUpdater } from '../core/live.ts'
import { resolveRelativePath } from '../core/paths.ts'
import type { ComponentNode } from '../core/types.ts'
import ActionComponent from './components/actions/Action.vue'
import BaseChildSchema from './components/ChildSchema.vue'
import BaseFieldWrapper from './components/fields/FieldWrapper.vue'
import IconComponent from './components/Icon.vue'
import BaseEntryWrapper from './components/infolists/EntryWrapper.vue'
import SchemaComponent from './components/Schema.vue'
import TextContent from './components/TextContent.vue'
import { useModalLevel, usePage } from './context.ts'
import FilamentPage from './pages/FilamentPage.vue'
import { NODE } from './registry.ts'

export { registerComponents, registerPages } from './registry.ts'
export type { FilamentComponentProps } from './registry.ts'
export type { ComponentNode } from '../core/types.ts'

export const Action = ActionComponent
export const Icon = IconComponent
export const Schema = SchemaComponent

/**
 * The serialised node of the component being rendered (`type`, `key`, `statePath`, `props`, `schemas`), or the one
 * given, as a computed ref. Throws outside a registered component when none is given.
 */
export function useNode(
    node?: MaybeRefOrGetter<ComponentNode | null | undefined>,
): ComputedRef<ComponentNode> {
    const contextNode = inject(NODE, null)

    if (node === undefined && !contextNode) {
        throw new Error(
            'useNode() needs a node: call it in a component registered with Filament, or pass the node.',
        )
    }

    return computed(() => {
        const current = toValue(node) ?? contextNode?.()

        if (!current) {
            throw new Error(
                'useNode() needs a node: call it in a component registered with Filament, or pass the node.',
            )
        }

        return current
    })
}

/** The node's serialised props (named after the PHP getters: `getLabel()` is `label`), as a computed ref. */
export function useNodeProps<
    T extends Record<string, any> = Record<string, any>,
>(node?: MaybeRefOrGetter<ComponentNode | null | undefined>): ComputedRef<T> {
    const current = useNode(node)

    return computed(() => current.value.props as T)
}

/**
 * A field's state in the page's form store and what a field component needs around it, as refs. `setState()` writes
 * the store and, for a `live()` field, refreshes the schema as built-in fields do: debounced (`live(debounce: …)`),
 * or when `onBlur()` is called for `live(onBlur: true)`. A control without a blur of its own (a click picks the
 * value) calls `onBlur()` right after `setState()`.
 */
export function useField<T = unknown>(
    node?: MaybeRefOrGetter<ComponentNode | null | undefined>,
) {
    const current = useNode(node)
    const page = usePage()
    const updater = createLiveUpdater(
        () => current.value,
        (statePath, oldValue) => page.refreshSchema(statePath, oldValue),
    )

    onBeforeUnmount(() => updater.dispose())

    const state = computed(() => {
        void page.version

        const statePath = current.value.statePath

        return (statePath ? page.store.get(statePath) : undefined) as T
    })

    const errors = computed<string[]>(() => {
        const statePath = current.value.statePath
        const error = statePath ? page.errors[statePath] : undefined

        if (!error) {
            return []
        }

        return Array.isArray(error) ? error : [error]
    })

    const props = computed(() => current.value.props)

    return {
        node: current,
        props,
        id: computed(() => props.value.id as string),
        statePath: computed(() => current.value.statePath),
        state,
        setState: (value: T): void => {
            const statePath = current.value.statePath

            if (!statePath) {
                return
            }

            const previousValue = page.store.get(statePath)

            page.setState(statePath, value)
            updater.onChange(previousValue)
        },
        onBlur: (): void => updater.onBlur(),
        errors,
        error: computed(() => errors.value[0] ?? null),
        isDisabled: computed(() => Boolean(props.value.isDisabled)),
        isRequired: computed(() => Boolean(props.value.isRequired)),
        isLive: computed(() => Boolean(props.value.isLive)),
        isLiveOnBlur: computed(() => Boolean(props.value.isLiveOnBlur)),
    }
}

/**
 * `$get()` and `$set()` over the page's form store, as Filament's `Get` and `Set` utilities: a path is relative to
 * the component's container (the parent of its state path) unless `isAbsolute` is given. `set(…, { isLive: true })`
 * refreshes the schema afterwards. `get()` is reactive when read in a template or a `computed()`.
 */
export function useSchemaState(
    node?: MaybeRefOrGetter<ComponentNode | null | undefined>,
) {
    const contextNode = inject(NODE, null)
    const page = usePage()

    const container = (): string => {
        const statePath = (toValue(node) ?? contextNode?.())?.statePath

        return statePath ? statePath.split('.').slice(0, -1).join('.') : ''
    }

    const resolve = (path: string, isAbsolute = false): string => {
        const base = container()

        return isAbsolute || !base ? path : resolveRelativePath(path, base)
    }

    return {
        get: <T = unknown>(
            path: string,
            options: { isAbsolute?: boolean } = {},
        ): T => {
            void page.version

            return page.store.get(resolve(path, options.isAbsolute)) as T
        },
        set: (
            path: string,
            value: unknown,
            options: { isAbsolute?: boolean; isLive?: boolean } = {},
        ): void => {
            const resolvedPath = resolve(path, options.isAbsolute)
            const previousValue = page.store.get(resolvedPath)

            page.setState(resolvedPath, value)

            if (options.isLive) {
                page.refreshSchema(resolvedPath, previousValue)
            }
        },
    }
}

/**
 * Calls a method the component's PHP class exposes to the front end through the page's `component` endpoint, with
 * the page's form state. Inside a modal, the open actions are sent and restored first.
 */
export function useComponentMethod(
    node?: MaybeRefOrGetter<ComponentNode | null | undefined>,
) {
    const current = useNode(node)
    const page = usePage()
    const modalLevel = useModalLevel()

    return <T = unknown>(
        method: string,
        args: Record<string, unknown> | unknown[] = [],
        signal?: AbortSignal,
    ) =>
        page.callComponentMethod<T>(
            current.value.key as string,
            method,
            args,
            modalLevel,
            signal,
        )
}

/**
 * Opens an action of the page by name (its modal), or runs it when it has none, through the page's action endpoint,
 * exactly as clicking its button does. The action must be visible and enabled for the user on the server.
 */
export function useMountAction() {
    const page = usePage()
    const modalLevel = useModalLevel()

    return (
        name: string,
        options: {
            arguments?: Record<string, unknown>
            context?: Record<string, unknown>
        } = {},
    ): void =>
        page.mountAction(
            {
                name,
                arguments: options.arguments ?? {},
                context: options.context ?? {},
            },
            true,
            modalLevel,
        )
}

/**
 * The state of a custom table column's cell or infolist entry, as a computed ref: the `state` prop the server sends
 * for a column or entry with its own `$view` (plain data: enums as their value, objects left out).
 */
export function useRecordState<T = unknown>(
    node?: MaybeRefOrGetter<ComponentNode | null | undefined>,
): ComputedRef<T> {
    const current = useNode(node)

    return computed(() => current.value.props.state as T)
}

const nodeProp = { type: Object as PropType<ComponentNode>, default: undefined }

/**
 * Filament's field wrapper (`Field::wrapEmbeddedHtml()`): the label with its required mark and slots (hints), the
 * helper text and the validation message around the default slot. `labelPrefix` and `labelSuffix` slots go inside
 * the label.
 */
export const FieldWrapper = defineComponent({
    name: 'FilamentFieldWrapper',
    props: {
        node: nodeProp,
        labelTag: {
            type: String as PropType<'label' | 'div'>,
            default: 'label',
        },
    },
    setup(props, { slots }) {
        const node = useNode(() => props.node)

        return () =>
            h(
                BaseFieldWrapper,
                { node: node.value, labelTag: props.labelTag },
                slots,
            )
    },
})

/**
 * Filament's infolist entry wrapper (`Entry::wrapEmbeddedHtml()`): the label, the slots around it and the default
 * slot as the content (linked to the entry's URL or mounting its action), which receives `isInteractive`.
 */
export const EntryWrapper = defineComponent({
    name: 'FilamentEntryWrapper',
    props: { node: nodeProp },
    setup(props, { slots }) {
        const node = useNode(() => props.node)

        return () => h(BaseEntryWrapper, { node: node.value }, slots)
    },
})

/** A child schema of the node (`default`, or a slot such as `footer`), rendered with Filament's grid. */
export const ChildSchema = defineComponent({
    name: 'FilamentChildSchema',
    props: { node: nodeProp, name: { type: String, default: 'default' } },
    setup(props) {
        const node = useNode(() => props.node)

        return () => h(BaseChildSchema, { node: node.value, name: props.name })
    },
})

/**
 * Filament's section card (`<x-filament::section>`): an optional header with an icon (a name the server put in the
 * page's icon map), heading, description and an `afterHeader` slot, and the default slot as its content.
 */
export const Section = defineComponent({
    name: 'FilamentSection',
    props: {
        heading: { type: String, default: null },
        description: { type: String, default: null },
        icon: { type: String, default: null },
    },
    setup(props, { slots }) {
        return () => {
            const hasHeading = Boolean(props.heading || slots.heading)
            const hasDescription = Boolean(
                props.description || slots.description,
            )
            const hasHeader =
                hasHeading ||
                hasDescription ||
                Boolean(props.icon) ||
                Boolean(slots.afterHeader)
            const content = slots.default?.()

            return h(
                'section',
                {
                    class: [
                        'fi-section',
                        { 'fi-section-has-header': hasHeader },
                    ],
                },
                [
                    hasHeader
                        ? h('header', { class: 'fi-section-header' }, [
                              h(IconComponent, { icon: props.icon }),
                              h(
                                  'div',
                                  {
                                      class: [
                                          'fi-section-header-content',
                                          {
                                              'fi-section-header-content-has-heading':
                                                  hasHeading || hasDescription,
                                          },
                                      ],
                                  },
                                  [
                                      hasHeading || hasDescription
                                          ? h(
                                                'div',
                                                {
                                                    class: 'fi-section-header-text-ctn',
                                                },
                                                [
                                                    hasHeading
                                                        ? h(
                                                              'h2',
                                                              {
                                                                  class: 'fi-section-header-heading',
                                                              },
                                                              slots.heading?.() ??
                                                                  props.heading,
                                                          )
                                                        : null,
                                                    hasDescription
                                                        ? h(
                                                              'p',
                                                              {
                                                                  class: 'fi-section-header-description',
                                                              },
                                                              slots.description?.() ??
                                                                  props.description,
                                                          )
                                                        : null,
                                                ],
                                            )
                                          : null,
                                      slots.afterHeader
                                          ? h(
                                                'div',
                                                {
                                                    class: 'fi-section-header-after-ctn',
                                                },
                                                slots.afterHeader(),
                                            )
                                          : null,
                                  ],
                              ),
                          ])
                        : null,
                    content
                        ? h('div', { class: 'fi-section-content-ctn' }, [
                              h(
                                  'div',
                                  { class: 'fi-section-content' },
                                  content,
                              ),
                          ])
                        : null,
                ],
            )
        }
    },
})

/**
 * A Filament page (`filament-panels::pages.page`): the panel layout, breadcrumbs, heading, subheading, header actions,
 * header and footer widgets, modals and notifications, with the default slot as its content (the page's content
 * schema when there is none). A custom page component passes on the props Inertia gives it (`v-bind="$attrs"`).
 */
export const Page = defineComponent({
    name: 'FilamentCustomPage',
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        return () =>
            h(
                FilamentPage,
                attrs,
                slots.default ? { default: slots.default } : undefined,
            )
    },
})

/** Renders text the server serialised (plain text, or `{ html }` for an `Htmlable`). */
export const Text = TextContent
