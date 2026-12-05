import { Fragment, useState } from 'react'
import type { FilamentComponentProps } from '../../registry.tsx'
import { usePage } from '../../context.tsx'
import { classNames, isFilled, plainText, textProps } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { ChildSchema, Schema } from '../schema.tsx'
import { Tooltip } from '../tooltip.tsx'

export function Grid({ node }: FilamentComponentProps) {
    return <ChildSchema node={node} />
}

export function EmbeddedSchema({ node }: FilamentComponentProps) {
    return <ChildSchema node={node} />
}

/**
 * A schema icon (such as a field's hint icon), as `Icon::toEmbeddedHtml()` renders it, with its tooltip.
 */
export function SchemaIcon({ node }: FilamentComponentProps) {
    const { icon, size, class: className, style, tooltip, ariaLabel } =
        node.props
    const label = isFilled(ariaLabel) ? ariaLabel : tooltip
    const element = (
        <Icon
            icon={icon}
            size={size}
            className={className}
            style={style}
            aria-hidden="true"
        />
    )

    return (
        <>
            {isFilled(tooltip) ? (
                <Tooltip content={tooltip} render={element} />
            ) : (
                element
            )}
            {isFilled(label) && (
                <span role="img" className="fi-sr-only" aria-label={plainText(label)} />
            )}
        </>
    )
}

export function Text({ node }: FilamentComponentProps) {
    const { content, isBadge, class: className } = node.props

    if (isBadge) {
        return (
            <span className={className}>
                <span className="fi-badge-label-ctn">
                    <span className="fi-badge-label" {...textProps(content)} />
                </span>
            </span>
        )
    }

    return <span className={className} {...textProps(content)} />
}

/**
 * A form submits to the page's own URL. The server only accepts the submit handler that this
 * `Form` component declares (`livewireSubmitHandler()` in PHP).
 */
export function Form({ node }: FilamentComponentProps) {
    const { submit } = usePage()
    const { id, submitHandler } = node.props

    return (
        <form
            id={id ?? undefined}
            className="fi-sc-form"
            noValidate
            onSubmit={(event) => {
                event.preventDefault()

                if (submitHandler) {
                    submit(submitHandler)
                }
            }}
        >
            <ChildSchema node={node} name="header" />
            <ChildSchema node={node} />
            <ChildSchema node={node} name="footer" />
        </form>
    )
}

export function Section({ node }: FilamentComponentProps) {
    const props = node.props
    const isCollapsible = props.isCollapsible && !props.isAside
    const storageKey = `filament:section:collapsed:${props.id}`
    const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
        if (props.shouldPersistCollapsed && props.id) {
            const stored = window.localStorage.getItem(storageKey)

            if (stored !== null) {
                return stored === 'true'
            }
        }

        return Boolean(props.isCollapsed)
    })

    const toggle = () => {
        setIsCollapsed((current) => {
            if (props.shouldPersistCollapsed && props.id) {
                window.localStorage.setItem(storageKey, String(!current))
            }

            return !current
        })
    }

    const hasHeading = isFilled(props.heading)
    const hasDescription = isFilled(props.description)
    const afterHeader = node.schemas?.after_header
    const hasAfterHeader = Boolean(afterHeader?.components?.length)
    const hasHeader =
        Boolean(props.icon) ||
        hasHeading ||
        hasDescription ||
        isCollapsible ||
        hasAfterHeader
    const content = node.schemas?.default
    const footer = node.schemas?.footer
    const hasContent = Boolean(content?.components?.length)
    const hasFooter = Boolean(footer?.components?.length)
    const contentId =
        props.id && (hasContent || hasFooter)
            ? `${props.id}-content`
            : undefined
    const headingId = props.id && hasHeading ? `${props.id}-heading` : undefined
    const descriptionId =
        props.id && hasDescription ? `${props.id}-description` : undefined
    const HeadingTag = (props.headingTag ?? 'h2') as 'h2'

    return (
        <div id={props.id ?? undefined} className="fi-sc-section">
            {isFilled(props.label) && (
                <div className="fi-sc-section-label-ctn">
                    <ChildSchema node={node} name="before_label" />
                    <div
                        className="fi-sc-section-label"
                        {...textProps(props.label)}
                    />
                    <ChildSchema node={node} name="after_label" />
                </div>
            )}

            {node.schemas?.above_content && (
                <div className="fi-sc-section-content-slot">
                    <ChildSchema node={node} name="above_content" />
                </div>
            )}

            <section
                aria-labelledby={headingId}
                aria-describedby={descriptionId}
                className={classNames('fi-section', {
                    'fi-section-not-contained': !props.isContained,
                    'fi-section-has-content-before': props.isContentBefore,
                    'fi-section-has-header': hasHeader,
                    'fi-aside': props.isAside,
                    'fi-compact': props.isCompact,
                    'fi-collapsible': isCollapsible,
                    'fi-divided': props.isDivided,
                    'fi-secondary': props.isSecondary,
                    'fi-collapsed': isCollapsible && isCollapsed,
                })}
            >
                {hasHeader && (
                    <header
                        className="fi-section-header"
                        onClick={(event) => {
                            if (
                                isCollapsible &&
                                !(event.target as HTMLElement).closest(
                                    '.fi-section-header-after-ctn',
                                )
                            ) {
                                toggle()
                            }
                        }}
                    >
                        <Icon
                            icon={props.icon}
                            size={props.iconSize}
                            className={props.iconClass}
                        />

                        {(hasHeading || hasDescription || hasAfterHeader) && (
                            <div
                                className={classNames(
                                    'fi-section-header-content',
                                    {
                                        'fi-section-header-content-has-heading':
                                            hasHeading || hasDescription,
                                    },
                                )}
                            >
                                {(hasHeading || hasDescription) && (
                                    <div className="fi-section-header-text-ctn">
                                        {hasHeading && (
                                            <HeadingTag
                                                id={headingId}
                                                className="fi-section-header-heading"
                                                {...textProps(props.heading)}
                                            />
                                        )}
                                        {hasDescription && (
                                            <p
                                                id={descriptionId}
                                                className="fi-section-header-description"
                                                {...textProps(
                                                    props.description,
                                                )}
                                            />
                                        )}
                                    </div>
                                )}

                                {hasAfterHeader && (
                                    <div className="fi-section-header-after-ctn">
                                        <Schema schema={afterHeader} />
                                    </div>
                                )}
                            </div>
                        )}

                        {isCollapsible && (
                            <button
                                type="button"
                                className={props.collapseButtonClass}
                                aria-label={
                                    isCollapsed
                                        ? props.expandLabel
                                        : props.collapseLabel
                                }
                                aria-expanded={!isCollapsed}
                                aria-controls={contentId}
                                onClick={(event) => {
                                    event.stopPropagation()
                                    toggle()
                                }}
                            >
                                <Icon icon={props.collapseIcon} />
                            </button>
                        )}
                    </header>
                )}

                {(hasContent || hasFooter) && (
                    <div id={contentId} className="fi-section-content-ctn">
                        <Schema schema={content} />

                        {hasFooter && (
                            <footer className="fi-section-footer">
                                <Schema schema={footer} />
                            </footer>
                        )}
                    </div>
                )}
            </section>

            <ChildSchema node={node} name="below_content" />
        </div>
    )
}

export const layoutComponents = {
    'Filament\\Schemas\\Components\\EmbeddedSchema': EmbeddedSchema,
    'filament-schemas::components.form': Form,
    // `Group` has no view of its own: its embedded HTML is overridden with the `Grid` view's name.
    'filament-schemas::components.grid': Grid,
    'filament-schemas::components.section': Section,
    'filament-schemas::components.text': Text,
    'Filament\\Schemas\\Components\\Icon': SchemaIcon,
}

export { Fragment }
