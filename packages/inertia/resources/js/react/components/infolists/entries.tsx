import { Link } from '@inertiajs/react'
import { useState, type ReactNode } from 'react'
import type { ComponentNode, Text } from '../../../core/types.ts'
import { usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    textProps,
} from '../../utilities.tsx'
import { Schema, SchemaComponent } from '../schema.tsx'
import { Tooltip } from '../tooltip.tsx'
import {
    attributeProps,
    ColorColumn,
    EmptyCell,
    IconColumn,
    ImageColumn,
    TextColumn,
    useCopyable,
    type ColumnComponentProps,
    type CopyableData,
} from '../table/columns.tsx'

/**
 * The markup of `Entry::wrapEmbeddedHtml()`: the label column (with the slots around the label, such as hints in
 * `after_label`), and the content column, whose content links to the entry's URL, mounts its action, or is a
 * `div`, with the slots around it (helper text is `below_content`).
 */
export function EntryWrapper({
    node,
    children,
}: {
    node: ComponentNode
    children: (isInteractive: boolean) => ReactNode
}) {
    const { mountAction } = usePage()
    const props = node.props
    const schemas = node.schemas ?? {}
    const hasLabel = isFilled(props.label)
    const hasLabelSchemas = [
        'above_label',
        'below_label',
        'before_label',
        'after_label',
    ].some((name) => schemas[name])
    const contentClass = classNames('fi-in-entry-content', props.alignmentClass)
    const isInteractive = Boolean(props.url || props.action)

    let content: ReactNode

    if (props.url) {
        content = props.shouldOpenUrlInNewTab ? (
            <a
                href={props.url}
                target="_blank"
                rel="noopener noreferrer"
                className={contentClass}
            >
                {children(true)}
            </a>
        ) : (
            <Link href={props.url} className={contentClass}>
                {children(true)}
            </Link>
        )
    } else if (props.action) {
        content = (
            <button
                type="button"
                className={contentClass}
                onClick={() => mountAction(props.action, true)}
            >
                {children(true)}
            </button>
        )
    } else {
        content = <div className={contentClass}>{children(isInteractive)}</div>
    }

    return (
        <div
            className={classNames(
                props.wrapperAttributes?.class,
                'fi-in-entry',
                {
                    'fi-in-entry-has-inline-label': props.hasInlineLabel,
                },
            )}
            style={parseStyle(props.wrapperAttributes?.style)}
        >
            {hasLabel && props.isLabelHidden && (
                <div
                    className="fi-in-entry-label fi-sr-only"
                    role="term"
                    {...textProps(props.label)}
                />
            )}

            {((hasLabel && !props.isLabelHidden) ||
                props.hasInlineLabel ||
                hasLabelSchemas) && (
                <div className="fi-in-entry-label-col">
                    <Schema schema={schemas.above_label} />

                    {((hasLabel && !props.isLabelHidden) ||
                        schemas.before_label ||
                        schemas.after_label) && (
                        <div className="fi-in-entry-label-ctn">
                            <Schema schema={schemas.before_label} />
                            {hasLabel && !props.isLabelHidden && (
                                <div
                                    className="fi-in-entry-label"
                                    role="term"
                                    {...textProps(props.label)}
                                />
                            )}
                            <Schema schema={schemas.after_label} />
                        </div>
                    )}

                    <Schema schema={schemas.below_label} />
                </div>
            )}

            <div className="fi-in-entry-content-col">
                {(props.hasAboveContent || schemas.above_content) && (
                    <div className="fi-in-entry-content-slot">
                        <Schema schema={schemas.above_content} />
                    </div>
                )}

                <div className="fi-in-entry-content-ctn" role="definition">
                    {(props.hasBeforeContent || schemas.before_content) && (
                        <div className="fi-in-entry-content-slot">
                            <Schema schema={schemas.before_content} />
                        </div>
                    )}

                    {content}

                    <Schema schema={schemas.after_content} />
                </div>

                <Schema schema={schemas.below_content} />
            </div>
        </div>
    )
}

/**
 * An entry whose content has the same markup as a table column's cell (with the `fi-in-` classes the server
 * computed), rendered with that column's component.
 */
function sharedEntry(Content: (props: ColumnComponentProps) => ReactNode) {
    return function Entry({ node }: FilamentComponentProps) {
        return (
            <EntryWrapper node={node}>
                {(isInteractive) => (
                    <Content
                        node={{ ...node, props: node.props.content ?? {} }}
                        column={null as any}
                        cell={null as any}
                        isInteractive={isInteractive}
                    />
                )}
            </EntryWrapper>
        )
    }
}

export const TextEntry = sharedEntry(TextColumn)
export const IconEntry = sharedEntry(IconColumn)
export const ImageEntry = sharedEntry(ImageColumn)
export const ColorEntry = sharedEntry(ColorColumn)

/**
 * `KeyValueEntry`, with the table of `toEmbeddedHtml()`.
 */
export function KeyValueEntry({ node }: FilamentComponentProps) {
    const props = node.props as {
        attributes: { class: string | null; style: string | null }
        keyLabel: string
        valueLabel: string
        rows: Array<{ key: string; value: Text }>
        placeholder: Text
    }

    return (
        <EntryWrapper node={node}>
            {() => (
                <table {...attributeProps(props.attributes)}>
                    <thead>
                        <tr>
                            <th scope="col">{props.keyLabel}</th>
                            <th scope="col">{props.valueLabel}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {props.rows.map((row, index) => (
                            <tr key={index}>
                                <th scope="row">{row.key}</th>
                                <td {...textProps(row.value)} />
                            </tr>
                        ))}
                        {props.rows.length === 0 && (
                            <tr>
                                <td
                                    colSpan={2}
                                    className="fi-in-placeholder"
                                    {...textProps(props.placeholder)}
                                />
                            </tr>
                        )}
                    </tbody>
                </table>
            )}
        </EntryWrapper>
    )
}

type CodeContent =
    | (Parameters<typeof EmptyCell>[0]['props'] & { isEmpty: true })
    | {
          isEmpty: false
          attributes: { class: string | null; style: string | null }
          html: string
          tooltip: Text
          copyable: CopyableData | null
      }

function CodeContentView({
    content,
    isInteractive,
}: {
    content: CodeContent & { isEmpty: false }
    isInteractive: boolean
}) {
    const isStandalone = Boolean(content.copyable) && !isInteractive
    const { feedback, triggerProps } = useCopyable(
        content.copyable,
        isStandalone,
    )
    const [isTooltipOpen, setIsTooltipOpen] = useState(false)

    return (
        <Tooltip
            content={feedback ?? content.tooltip}
            isAlwaysMounted={Boolean(content.copyable)}
            open={feedback !== null || isTooltipOpen}
            onOpenChange={(open) =>
                setIsTooltipOpen(open && isFilled(content.tooltip))
            }
            render={
                <div
                    {...attributeProps(content.attributes)}
                    {...triggerProps}
                    dangerouslySetInnerHTML={{ __html: content.html }}
                />
            }
        />
    )
}

/**
 * `CodeEntry`: the code highlighted on the server by Phiki (as Blade renders it), copyable.
 */
export function CodeEntry({ node }: FilamentComponentProps) {
    const content = node.props.content as CodeContent

    return (
        <EntryWrapper node={node}>
            {(isInteractive) =>
                content.isEmpty ? (
                    <EmptyCell props={content} />
                ) : (
                    <CodeContentView
                        content={content}
                        isInteractive={isInteractive}
                    />
                )
            }
        </EntryWrapper>
    )
}

/**
 * `RepeatableEntry` in its list and table layouts. Each item is the entry's child schema under the item's key.
 */
export function RepeatableEntry({ node }: FilamentComponentProps) {
    const props = node.props
    const schemas = node.schemas ?? {}

    return (
        <EntryWrapper node={node}>
            {() => {
                if (props.layout === 'empty') {
                    return <EmptyCell props={props.content} />
                }

                const keys = props.itemKeys as string[]

                if (props.layout === 'table') {
                    const columns = props.tableColumns as Array<{
                        label: string
                        isLabelHidden: boolean
                        class: string
                        width: string | null
                    }>

                    return (
                        <div {...attributeProps(props.attributes)}>
                            <table>
                                <thead>
                                    <tr>
                                        {columns.map((column, index) => (
                                            <th
                                                key={index}
                                                scope="col"
                                                className={
                                                    column.class || undefined
                                                }
                                                style={
                                                    column.width
                                                        ? {
                                                              width: column.width,
                                                          }
                                                        : undefined
                                                }
                                            >
                                                {column.isLabelHidden ? (
                                                    <span className="fi-sr-only">
                                                        {column.label}
                                                    </span>
                                                ) : (
                                                    column.label
                                                )}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {keys.map((key) => (
                                        <tr key={key}>
                                            {(schemas[key]?.components ?? [])
                                                .slice(0, columns.length)
                                                .map((component, index) => (
                                                    <td
                                                        key={
                                                            component.key ??
                                                            index
                                                        }
                                                    >
                                                        <SchemaComponent
                                                            node={component}
                                                            isInline={false}
                                                        />
                                                    </td>
                                                ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )
                }

                return (
                    <ul {...attributeProps(props.attributes)}>
                        {keys.map((key) => (
                            <li key={key} className="fi-in-repeatable-item">
                                <Schema schema={schemas[key]} />
                            </li>
                        ))}
                    </ul>
                )
            }}
        </EntryWrapper>
    )
}

export const entryComponents = {
    // Entries without a `$view` are keyed by the class whose embedded HTML renders them.
    'Filament\\Infolists\\Components\\TextEntry': TextEntry,
    'Filament\\Infolists\\Components\\IconEntry': IconEntry,
    'Filament\\Infolists\\Components\\ImageEntry': ImageEntry,
    'Filament\\Infolists\\Components\\ColorEntry': ColorEntry,
    'Filament\\Infolists\\Components\\KeyValueEntry': KeyValueEntry,
    'Filament\\Infolists\\Components\\CodeEntry': CodeEntry,
    'Filament\\Infolists\\Components\\RepeatableEntry': RepeatableEntry,
}
