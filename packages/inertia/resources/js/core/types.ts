import type { Expression } from './expressions.ts'

export type Text = string | { html: string } | null | undefined

export type HtmlAttributes = { class?: string | null; style?: string | null }

export type SchemaNode = {
    type: 'schema'
    key: string | null
    statePath: string | null
    attributes: HtmlAttributes
    isInline: boolean
    hasGap: boolean
    isDense: boolean
    alignment: string | null
    isDisabled: boolean
    components: ComponentNode[]
}

export type ComponentNode = {
    /** The component's view name, which the registry looks its front-end component up by. */
    type: string
    kind?: string
    key: string | null
    statePath: string | null
    gridColumn?: HtmlAttributes
    maxWidth?: string | null
    isGridContainer?: boolean
    isLiberatedFromContainerGrid?: boolean
    visibility: Expression | null
    props: Record<string, any>
    schemas: Record<string, SchemaNode>
}

export type IconDefinition =
    | { type: 'svg'; attributes: Record<string, string>; content: string }
    | { type: 'img'; src: string }
    | { type: 'html'; content: string }

export type NotificationNode = {
    id: string
    class: string
    status: string | null
    title: Text
    body: Text
    date: string | null
    icon: string | null
    iconClass: string
    duration: number | 'persistent'
    closeIcon: string | null
    closeLabel: string
}

export type PageNode = {
    title: string
    heading: Text
    subheading: Text
    maxContentWidth: string | null
    content: SchemaNode | null
    state: Record<string, unknown>
    url: string
    icons: Record<string, IconDefinition>
    [key: string]: any
}
