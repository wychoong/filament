import { Link } from '@inertiajs/react'
import {
    cloneElement,
    Fragment,
    useEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type MouseEvent,
    type ReactElement,
    type ReactNode,
} from 'react'
import type {
    ComponentNode,
    HtmlAttributes,
    Text,
} from '../../../core/types.ts'
import { Action } from '../actions/action.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    textProps,
} from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'

/** A column's configuration, sent once per table (`Column::toFrontendArray()`). */
export type ColumnNode = {
    type: string
    kind: 'column'
    name: string
    label: Text
    attributes: HtmlAttributes
    alignment: string | null
    width: string | null
    canGrow: boolean
    canHeaderWrap: boolean
    headerTooltip: Text
    isSortable: boolean
    isSearchable: boolean
    isToggleable: boolean
    isToggledHiddenByDefault: boolean
    props: Record<string, any>
    sortDirection: 'asc' | 'desc' | null
    nextSort: string | null
}

/** The data of one cell (`Column::toFrontendCellArray()`) and where a click on it goes. */
export type CellNode = {
    name: string
    class: string | null
    style: string | null
    props: Record<string, any>
    url: string | null
    hasColumnUrl: boolean
    shouldOpenUrlInNewTab: boolean
    action: {
        name: string
        arguments: Record<string, unknown>
        context: Record<string, unknown>
    } | null
}

/**
 * What a column component receives: `node.props` is the cell's data, `column` the column's configuration,
 * and `isInteractive` whether the cell is wrapped in a link or button.
 */
export type ColumnComponentProps = FilamentComponentProps & {
    column: ColumnNode
    cell: CellNode
    isInteractive: boolean
}

export type CopyableData = {
    state: string
    message: string
    duration: number
    label: string
    failureMessage: string
}

type TextItem = {
    attributes?: HtmlAttributes
    content: HtmlAttributes | null
    text: Text
    parts: Array<{
        text: Text
        url: string | null
        shouldOpenUrlInNewTab: boolean
    }> | null
    url: string | null
    shouldOpenUrlInNewTab: boolean
    icon: string | null
    iconSize: string
    iconAttributes: HtmlAttributes | null
    iconPosition: 'before' | 'after'
    tooltip: Text
    copyable: CopyableData | null
    isOverListLimit?: boolean
}

export type EmptyCellProps = {
    isEmpty: true
    /** `fi-in` for an infolist entry, whose content shares these components; `fi-ta` (the default) for a cell. */
    classPrefix?: string
    attributes: HtmlAttributes
    placeholder: Text
    emptyTooltip: Text
}

type TextCellProps =
    | EmptyCellProps
    | {
          isEmpty: false
          classPrefix?: string
          layout: 'single' | 'block' | 'list'
          prefixActions?: ComponentNode[]
          suffixActions?: ComponentNode[]
          attributes: HtmlAttributes
          items: TextItem[]
          isParagraph?: boolean
          descriptionAbove?: Text
          descriptionBelow?: Text
          listLimit?: {
              isExpandable: boolean
              expandLabel: string | null
              collapseLabel: string | null
              message: string | null
          } | null
      }

type IconItem = {
    icon: string | null
    size: string
    attributes: HtmlAttributes
    tooltip: Text
    textAlternative: string | null
    url: string | null
    shouldOpenUrlInNewTab: boolean
}

type IconCellProps =
    | EmptyCellProps
    | {
          isEmpty: false
          attributes: HtmlAttributes
          items: IconItem[]
      }

export function attributeProps(attributes: HtmlAttributes | null | undefined) {
    return {
        className: attributes?.class ?? undefined,
        style: parseStyle(attributes?.style),
    }
}

/**
 * A link inside a cell. A URL of the same panel is visited through Inertia, as cell links are.
 */
export function ItemLink({
    url,
    shouldOpenUrlInNewTab,
    content,
}: {
    url: string
    shouldOpenUrlInNewTab: boolean
    content: ContentProps
}) {
    if (shouldOpenUrlInNewTab) {
        return (
            <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                {...content}
            />
        )
    }

    return <Link href={url} {...content} />
}

type ContentProps = {
    children?: ReactNode
    dangerouslySetInnerHTML?: { __html: string }
}

/**
 * The empty state of a column's cell: its placeholder, with the column's empty tooltip.
 */
export function EmptyCell({ props }: { props: EmptyCellProps }) {
    return (
        <Tooltip
            content={props.emptyTooltip}
            render={<div {...attributeProps(props.attributes)} />}
        >
            {isFilled(props.placeholder) && (
                <p
                    className={`${props.classPrefix ?? 'fi-ta'}-placeholder`}
                    {...textProps(props.placeholder)}
                />
            )}
        </Tooltip>
    )
}

/**
 * The content of a text item, with its icon before or after it, as the embedded HTML of `TextColumn`,
 * as props for the element it goes in. HTML that the server marked as safe (`html()` and `markdown()`,
 * sanitised by the same sanitiser as Blade, or an `Htmlable` state) is set as the element's inner HTML
 * when it is the item's only content, so the markup matches Blade's.
 */
function textItemContentProps(item: TextItem): ContentProps {
    const text = item.text
    const isHtml = Boolean(text && typeof text === 'object')

    if (isHtml && !item.icon && !item.url && !item.parts) {
        return textProps(text) as ContentProps
    }

    const icon = item.icon ? (
        <Icon
            icon={item.icon}
            size={item.iconSize}
            className={item.iconAttributes?.class}
            style={item.iconAttributes?.style}
            aria-hidden="true"
        />
    ) : null

    let content: ReactNode

    if (item.parts) {
        content = item.parts.map((part, index) => (
            <Fragment key={index}>
                {index > 0 && ', '}
                {part.url ? (
                    <ItemLink
                        url={part.url}
                        shouldOpenUrlInNewTab={part.shouldOpenUrlInNewTab}
                        content={textProps(part.text) as ContentProps}
                    />
                ) : part.text && typeof part.text === 'object' ? (
                    <span {...textProps(part.text)} />
                ) : (
                    part.text
                )}
            </Fragment>
        ))
    } else if (item.url) {
        content = (
            <ItemLink
                url={item.url}
                shouldOpenUrlInNewTab={item.shouldOpenUrlInNewTab}
                content={textProps(text) as ContentProps}
            />
        )
    } else if (isHtml) {
        content = <span {...textProps(text)} />
    } else {
        content = text
    }

    return {
        children: (
            <>
                {item.iconPosition === 'before' && icon}
                {item.iconPosition === 'before' && icon && ' '}
                {content}
                {item.iconPosition === 'after' && icon && ' '}
                {item.iconPosition === 'after' && icon}
            </>
        ),
    }
}

/**
 * The `<span>` around an item's content when it is a badge, copyable or has a tooltip, with the copy
 * behaviour of `filamentCopyable`: a press copies the state and shows the copy message as a tooltip for
 * the message's duration. On its own (not inside the cell's link or button, and without links inside),
 * it is a button for the keyboard, labelled with the copy label, and announces the message.
 */
/**
 * The copy behaviour of `filamentCopyable`: a press copies the state and shows the copy message as a tooltip
 * for the message's duration. Inside a link or button the message is shown as soon as the copy starts; on its
 * own (`isStandalone`), after it, or the failure message if the copy fails, and Enter and Space press it.
 */
export function useCopyable(
    copyable: CopyableData | null | undefined,
    isStandalone: boolean,
) {
    const [feedback, setFeedback] = useState<string | null>(null)
    const feedbackTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
    const isCopying = useRef(false)

    useEffect(
        () => () => {
            if (feedbackTimeout.current) {
                clearTimeout(feedbackTimeout.current)
            }
        },
        [],
    )

    const showFeedback = (message: string) => {
        if (feedbackTimeout.current) {
            clearTimeout(feedbackTimeout.current)
        }

        setFeedback(message)

        feedbackTimeout.current = setTimeout(
            () => setFeedback(null),
            copyable?.duration ?? 2000,
        )
    }

    const copy = async (event: MouseEvent<HTMLElement>) => {
        if (!copyable) {
            return
        }

        event.preventDefault()
        event.stopPropagation()

        if (!isStandalone) {
            window.navigator.clipboard.writeText(copyable.state).catch(() => {})
            showFeedback(copyable.message)

            return
        }

        if (isCopying.current) {
            return
        }

        isCopying.current = true

        try {
            await window.navigator.clipboard.writeText(copyable.state)
            showFeedback(copyable.message)
        } catch {
            showFeedback(copyable.failureMessage)
        } finally {
            isCopying.current = false
        }
    }

    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (!isStandalone || event.target !== event.currentTarget) {
            return
        }

        if (event.key === 'Enter') {
            event.preventDefault()

            if (!event.repeat) {
                event.currentTarget.click()
            }
        }

        if (event.key === ' ') {
            event.preventDefault()
        }
    }

    const onKeyUp = (event: KeyboardEvent<HTMLElement>) => {
        if (
            isStandalone &&
            event.key === ' ' &&
            event.target === event.currentTarget
        ) {
            event.preventDefault()
            event.currentTarget.click()
        }
    }

    return {
        feedback,
        triggerProps: copyable
            ? {
                  role: isStandalone ? 'button' : undefined,
                  tabIndex: isStandalone ? 0 : undefined,
                  'aria-label': isStandalone ? copyable.label : undefined,
                  onClick: copy,
                  onKeyDown,
                  onKeyUp,
              }
            : {},
    }
}

/**
 * The `<span>` around an item's content when it is a badge, copyable or has a tooltip, with the copy
 * behaviour of `filamentCopyable` (`useCopyable()`). On its own (not inside the cell's link or button, and
 * without links inside), it is a button for the keyboard, labelled with the copy label, and announces the
 * message.
 */
function TextItemContentWrapper({
    item,
    isInteractive,
    render,
}: {
    item: TextItem
    isInteractive: boolean
    /** The item's element; the content goes in it, or in the `<span>` inside it when there is one. */
    render: ReactElement
}) {
    const [isTooltipOpen, setIsTooltipOpen] = useState(false)
    const copyable = item.copyable
    const hasLinks =
        Boolean(item.url) || Boolean(item.parts?.some((part) => part.url))
    const isStandalone = Boolean(copyable) && !isInteractive && !hasLinks
    const { feedback, triggerProps } = useCopyable(copyable, isStandalone)

    const content = textItemContentProps(item)

    if (!item.content) {
        return cloneElement(render, content)
    }

    const trigger = (
        <span
            {...attributeProps(item.content)}
            {...triggerProps}
            dangerouslySetInnerHTML={content.dangerouslySetInnerHTML}
        />
    )

    return cloneElement(
        render,
        undefined,
        <>
            <Tooltip
                content={feedback ?? item.tooltip}
                render={trigger}
                isAlwaysMounted={Boolean(copyable)}
                open={feedback !== null || isTooltipOpen}
                onOpenChange={(open) =>
                    setIsTooltipOpen(open && isFilled(item.tooltip))
                }
            >
                {content.children}
            </Tooltip>
            {isStandalone && (
                <span className="fi-sr-only" role="status" aria-live="polite">
                    {feedback ?? ''}
                </span>
            )}
        </>,
    )
}

function TextItemElement({
    as: Element,
    item,
    isInteractive,
    isHidden = false,
}: {
    as: 'p' | 'li'
    item: TextItem
    isInteractive: boolean
    isHidden?: boolean
}) {
    return (
        <TextItemContentWrapper
            item={item}
            isInteractive={isInteractive}
            render={
                <Element
                    {...attributeProps(item.attributes)}
                    hidden={isHidden || undefined}
                />
            }
        />
    )
}

/**
 * Renders a `TextColumn` cell with the same markup as `TextColumn::toEmbeddedHtml()`.
 */
export function TextColumn({ node, isInteractive }: ColumnComponentProps) {
    const props = node.props as TextCellProps
    const [isLimited, setIsLimited] = useState(true)

    if (props.isEmpty) {
        return <EmptyCell props={props} />
    }

    if (props.layout === 'single') {
        const item = props.items[0]

        return (
            <TextItemContentWrapper
                item={item}
                isInteractive={isInteractive}
                render={<div {...attributeProps(props.attributes)} />}
            />
        )
    }

    if (props.layout === 'list') {
        return (
            <ul {...attributeProps(props.attributes)}>
                {props.items.map((item, index) => (
                    <TextItemElement
                        key={index}
                        as="li"
                        item={item}
                        isInteractive={isInteractive}
                    />
                ))}
            </ul>
        )
    }

    const listLimit = props.listLimit
    const prefix = props.classPrefix ?? 'fi-ta'
    const prefixActions = props.prefixActions ?? []
    const suffixActions = props.suffixActions ?? []
    const isAffixed = prefixActions.length > 0 || suffixActions.length > 0

    const content = (
        <>
            {isFilled(props.descriptionAbove) && (
                <p
                    className="fi-ta-text-description"
                    {...textProps(props.descriptionAbove)}
                />
            )}

            {props.isParagraph ? (
                <TextItemElement
                    as="p"
                    item={props.items[0]}
                    isInteractive={isInteractive}
                />
            ) : (
                <ul>
                    {props.items.map((item, index) => (
                        <TextItemElement
                            key={index}
                            as="li"
                            item={item}
                            isInteractive={isInteractive}
                            isHidden={
                                Boolean(item.isOverListLimit) && isLimited
                            }
                        />
                    ))}
                </ul>
            )}

            {listLimit && (
                <div className={`${prefix}-text-list-limited-message`}>
                    {listLimit.isExpandable ? (
                        // A `<div role="button">` without `tabindex`, as in Blade: the cell's content can be
                        // inside a link or button, where interactive content is invalid.
                        <div
                            role="button"
                            aria-expanded={!isLimited}
                            className="fi-link fi-size-xs"
                            onClick={(event) => {
                                event.preventDefault()
                                event.stopPropagation()
                                setIsLimited(!isLimited)
                            }}
                        >
                            {isLimited
                                ? listLimit.expandLabel
                                : listLimit.collapseLabel}
                        </div>
                    ) : (
                        listLimit.message
                    )}
                </div>
            )}

            {isFilled(props.descriptionBelow) && (
                <p
                    className="fi-ta-text-description"
                    {...textProps(props.descriptionBelow)}
                />
            )}
        </>
    )

    // An entry's prefix and suffix actions (`TextEntry::prefixAction()`) around its content, as `fi-in-text-affixed`.
    return (
        <div {...attributeProps(props.attributes)}>
            {prefixActions.length > 0 && (
                <div className={`${prefix}-text-affix`}>
                    {prefixActions.map((action, index) => (
                        <Action key={action.key ?? index} node={action} />
                    ))}
                </div>
            )}
            {isAffixed ? (
                <div className={`${prefix}-text-affixed-content`}>
                    {content}
                </div>
            ) : (
                content
            )}
            {suffixActions.length > 0 && (
                <div className={`${prefix}-text-affix`}>
                    {suffixActions.map((action, index) => (
                        <Action key={action.key ?? index} node={action} />
                    ))}
                </div>
            )}
        </div>
    )
}

/**
 * Renders an `IconColumn` cell with the same markup as `IconColumn::toEmbeddedHtml()`: each icon, with
 * its tooltip, followed by its text alternative for assistive technology.
 */
export function IconColumn({ node }: ColumnComponentProps) {
    const props = node.props as IconCellProps

    if (props.isEmpty) {
        return <EmptyCell props={props} />
    }

    return (
        <div {...attributeProps(props.attributes)}>
            {props.items.map((item, index) => {
                const icon = (
                    <>
                        <Tooltip
                            content={item.tooltip}
                            render={
                                <Icon
                                    icon={item.icon}
                                    size={item.size}
                                    className={item.attributes.class}
                                    style={item.attributes.style}
                                />
                            }
                        />
                        {item.textAlternative && (
                            <span className="fi-sr-only">
                                {item.textAlternative}
                            </span>
                        )}
                    </>
                )

                return item.url ? (
                    <ItemLink
                        key={index}
                        url={item.url}
                        shouldOpenUrlInNewTab={item.shouldOpenUrlInNewTab}
                        content={{ children: icon }}
                    />
                ) : (
                    <Fragment key={index}>{icon}</Fragment>
                )
            })}
        </div>
    )
}

type ImageCellProps =
    | EmptyCellProps
    | {
          isEmpty: false
          attributes: HtmlAttributes
          items: Array<{
              src: string | null
              alt: string
              attributes: HtmlAttributes
              tooltip: Text
              url: string | null
              shouldOpenUrlInNewTab: boolean
          }>
          remaining: {
              text: string
              attributes: HtmlAttributes
              tooltip: Text
          } | null
      }

/**
 * Renders an `ImageColumn` cell with the same markup as `ImageColumn::toEmbeddedHtml()`: each image (sized,
 * circular, square or stacked by the classes and styles the server computed), linked when it has a URL, and
 * the "+n" remaining text when the list is limited.
 */
export function ImageColumn({ node }: ColumnComponentProps) {
    const props = node.props as ImageCellProps

    if (props.isEmpty) {
        return <EmptyCell props={props} />
    }

    return (
        <div {...attributeProps(props.attributes)}>
            {props.items.map((item, index) => {
                const image = (
                    <Tooltip
                        content={item.tooltip}
                        render={
                            <img
                                src={item.src ?? undefined}
                                alt={item.alt}
                                {...attributeProps(item.attributes)}
                            />
                        }
                    />
                )

                return item.url ? (
                    <ItemLink
                        key={index}
                        url={item.url}
                        shouldOpenUrlInNewTab={item.shouldOpenUrlInNewTab}
                        content={{ children: image }}
                    />
                ) : (
                    <Fragment key={index}>{image}</Fragment>
                )
            })}

            {props.remaining && (
                <Tooltip
                    content={props.remaining.tooltip}
                    render={
                        <div {...attributeProps(props.remaining.attributes)} />
                    }
                >
                    {props.remaining.text}
                </Tooltip>
            )}
        </div>
    )
}

type ColorItem = {
    attributes: HtmlAttributes
    color: string | null
    /** The swatch's accessible name (an entry's tooltip or colour); a column names it by its colour. */
    ariaLabel?: string | null
    tooltip: Text
    copyable: CopyableData | null
}

type ColorCellProps =
    | EmptyCellProps
    | {
          isEmpty: false
          attributes: HtmlAttributes
          items: ColorItem[]
      }

/**
 * A colour swatch, named as an image for assistive technology unless it is copyable, where the copy
 * behaviour gives it button semantics on its own (`filamentCopyable`).
 */
function ColorSwatch({
    item,
    isInteractive,
}: {
    item: ColorItem
    isInteractive: boolean
}) {
    const isStandalone = Boolean(item.copyable) && !isInteractive
    const { feedback, triggerProps } = useCopyable(item.copyable, isStandalone)
    const [isTooltipOpen, setIsTooltipOpen] = useState(false)
    const name =
        item.ariaLabel !== undefined
            ? item.ariaLabel
            : item.copyable
              ? null
              : item.color
    const isNamed = Boolean(name)

    return (
        <Tooltip
            content={feedback ?? item.tooltip}
            isAlwaysMounted={Boolean(item.copyable)}
            open={feedback !== null || isTooltipOpen}
            onOpenChange={(open) =>
                setIsTooltipOpen(open && isFilled(item.tooltip))
            }
            render={
                <div
                    {...attributeProps(item.attributes)}
                    role={isNamed ? 'img' : undefined}
                    aria-label={isNamed ? (name ?? undefined) : undefined}
                    {...triggerProps}
                />
            }
        />
    )
}

/**
 * Renders a `ColorColumn` cell with the same markup as `ColorColumn::toEmbeddedHtml()`.
 */
export function ColorColumn({ node, isInteractive }: ColumnComponentProps) {
    const props = node.props as ColorCellProps

    if (props.isEmpty) {
        return <EmptyCell props={props} />
    }

    return (
        <div {...attributeProps(props.attributes)}>
            {props.items.map((item, index) => (
                <ColorSwatch
                    key={index}
                    item={item}
                    isInteractive={isInteractive}
                />
            ))}
        </div>
    )
}

export const columnComponents = {
    // Columns without a `$view` are keyed by the class whose embedded HTML renders them.
    'Filament\\Tables\\Columns\\IconColumn': IconColumn,
    'Filament\\Tables\\Columns\\TextColumn': TextColumn,
    'Filament\\Tables\\Columns\\ImageColumn': ImageColumn,
    'Filament\\Tables\\Columns\\ColorColumn': ColorColumn,
}
