import { router } from '@inertiajs/react'
import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import {
    ACTION_VIEW_CLASSES,
    type ActionGroupNode,
    type ActionNode,
    actionTitle,
    listenToKeyBindings,
    parsePlacement,
    performActionClick,
} from '../../../core/actions.ts'
import {
    Menu,
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
} from '@ui-sdk/react/menu'
import { useModalLevel, usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    plainText,
    textProps,
} from '../../utilities.tsx'
import { Icon } from '../icon.tsx'

export type { ActionNode, ActionGroupNode } from '../../../core/actions.ts'
export { parsePlacement } from '../../../core/actions.ts'

function useKeyBindings(
    keyBindings: string[],
    element: RefObject<HTMLElement | null>,
): void {
    useEffect(
        () => listenToKeyBindings(keyBindings, () => element.current),
        [keyBindings.join(','), element],
    )
}

/**
 * What a click on an action does (`performActionClick()` in the shared core): visit or post to its URL, run its
 * JavaScript, close the modal it is in, run the open action, or open (when it has a modal) or run the action itself.
 */
export function useActionClick(
    node: ActionNode,
    handleClick?: () => void,
    onClicked?: () => void,
): (event?: MouseEvent | Event) => void {
    const page = usePage()
    const nestingIndex = useModalLevel()

    return (event?: MouseEvent | Event) =>
        performActionClick(node, {
            page,
            router,
            nestingIndex,
            event: event as Event | undefined,
            handleClick,
            onClicked,
        })
}

/**
 * The inside of an action, as the Blade button, link, icon button, badge and dropdown item render it.
 */
function ActionContent({ node }: { node: ActionNode }) {
    const icon = (
        <Icon
            icon={node.icon}
            size={node.iconSize ?? 'md'}
            className={node.iconClass ?? undefined}
        />
    )

    const viewClass = ACTION_VIEW_CLASSES[node.view]

    if (node.view === 'grouped') {
        return (
            <>
                {icon}
                <span
                    className="fi-dropdown-list-item-label"
                    {...textProps(node.label)}
                />
                {isFilled(node.badge) && (
                    <span
                        className={node.badgeClass ?? 'fi-badge'}
                        {...textProps(node.badge)}
                    />
                )}
            </>
        )
    }

    const badge = isFilled(node.badge) ? (
        <div className={`${viewClass}-badge-ctn`}>
            <span
                className={node.badgeClass ?? 'fi-badge'}
                {...textProps(node.badge)}
            />
        </div>
    ) : null

    if (node.view === 'icon-button') {
        return (
            <>
                {icon}
                {badge}
            </>
        )
    }

    return (
        <>
            {node.iconPosition === 'before' && icon}
            {!node.isLabelHidden &&
                (node.view === 'link' ? (
                    <span
                        className="fi-link-label"
                        {...textProps(node.label)}
                    />
                ) : node.view === 'badge' ? (
                    <span className="fi-badge-label-ctn">
                        <span
                            className="fi-badge-label"
                            {...textProps(node.label)}
                        />
                    </span>
                ) : (
                    <span {...textProps(node.label)} />
                ))}
            {node.iconPosition === 'after' && icon}
            {badge}
        </>
    )
}

/**
 * Renders an action with the same tag, classes and content as `Action::toHtml()` for the button, link,
 * icon button, badge and dropdown item views, or an action group (`kind: 'group'`), which uses the
 * same view names for its trigger.
 */
export function Action({
    node: serialisedNode,
    onClick: handleClick,
    onClicked,
    elementProps,
}: FilamentComponentProps & {
    /** Replaces what a click does, for actions the browser handles itself, such as applying table filters. */
    onClick?: () => void
    /** Runs after a click, such as closing the menu the action is in. */
    onClicked?: () => void
    /**
     * Extra attributes, listeners and a ref for the action's element, such as a drag handle's (the reorder action of a
     * repeater is the handle the keyboard picks an item up from).
     */
    elementProps?: ActionElementProps
}) {
    if ((serialisedNode as { kind?: string }).kind === 'group') {
        return (
            <ActionGroup node={serialisedNode as unknown as ActionGroupNode} />
        )
    }

    return (
        <SingleAction
            node={serialisedNode as unknown as ActionNode}
            onClick={handleClick}
            onClicked={onClicked}
            elementProps={elementProps}
        />
    )
}

export type ActionElementProps = Record<string, unknown> & {
    ref?: (element: HTMLElement | null) => void
}

function SingleAction({
    node,
    onClick: handleClick,
    onClicked,
    elementProps,
}: {
    node: ActionNode
    onClick?: () => void
    onClicked?: () => void
    elementProps?: ActionElementProps
}) {
    const { isSubmitting } = usePage()
    const element = useRef<HTMLElement | null>(null)
    const onClick = useActionClick(node, handleClick, onClicked)

    useKeyBindings(node.isDisabled ? [] : node.keyBindings, element)

    const isSubmitButton = Boolean(node.submit)
    const isProcessing =
        (isSubmitButton || node.callsMountedAction) && isSubmitting
    const tag = node.url && !node.shouldPostToUrl ? 'a' : 'button'
    const label = plainText(node.label)

    const { ref: elementRef, ...extraProps } = elementProps ?? {}

    const sharedProps = {
        ...extraProps,
        ref: ((instance: HTMLElement | null) => {
            element.current = instance
            elementRef?.(instance)
        }) as never,
        className: classNames(node.attributes.class, {
            'fi-processing': isProcessing,
        }),
        style: parseStyle(node.attributes.style),
        title: actionTitle(node),
        'aria-label':
            node.view === 'icon-button' || node.isLabelHidden
                ? label
                : undefined,
        'aria-disabled': node.isDisabled || isProcessing ? true : undefined,
        'aria-busy': isProcessing ? true : undefined,
        role: node.view === 'grouped' ? 'menuitem' : undefined,
        onClick,
    }

    if (tag === 'a') {
        return (
            <a
                {...sharedProps}
                href={node.url ?? undefined}
                target={node.shouldOpenUrlInNewTab ? '_blank' : undefined}
                rel={
                    node.shouldOpenUrlInNewTab
                        ? 'noopener noreferrer'
                        : undefined
                }
            >
                <ActionContent node={node} />
            </a>
        )
    }

    return (
        <button
            {...sharedProps}
            type={isSubmitButton ? 'submit' : 'button'}
            form={node.formId ?? undefined}
            disabled={node.isDisabled && !isFilled(node.tooltip)}
        >
            <ActionContent node={node} />
        </button>
    )
}

function renderNode(node: ActionNode | ActionGroupNode, index: number) {
    return (
        <Action
            key={node.key ?? index}
            node={node as unknown as FilamentComponentProps['node']}
        />
    )
}

/**
 * Renders an action group as `ActionGroup::toEmbeddedHtml()` does: a dropdown with its trigger and its
 * lists of actions, a button group, or its actions side by side. The dropdown's behaviour (menu roles,
 * focus, arrow keys, typeahead, nested groups as submenus) comes from UI SDK's `Menu`.
 */
export function ActionGroup({ node }: { node: ActionGroupNode }) {
    if (node.layout === 'buttonGroup') {
        return (
            <div className="fi-btn-group">
                {(node.actions ?? []).map(renderNode)}
            </div>
        )
    }

    if (node.layout === 'inline' || !node.trigger || !node.dropdown) {
        return <>{(node.actions ?? []).map(renderNode)}</>
    }

    const trigger = node.trigger
    const dropdown = node.dropdown
    const { side, align } = parsePlacement(dropdown.placement)

    return (
        <div className={dropdown.class ?? 'fi-dropdown'}>
            <Menu>
                <div className="fi-dropdown-trigger">
                    <MenuTrigger
                        type="button"
                        className={trigger.attributes.class ?? undefined}
                        style={parseStyle(trigger.attributes.style)}
                        title={actionTitle(trigger)}
                        aria-label={
                            trigger.isLabelHidden
                                ? plainText(trigger.label)
                                : undefined
                        }
                    >
                        <ActionContent node={trigger} />
                    </MenuTrigger>
                </div>

                <MenuContent
                    side={side}
                    align={align}
                    sideOffset={dropdown.offset}
                    className={dropdown.panelClass ?? 'fi-dropdown-panel'}
                    style={
                        dropdown.maxHeight
                            ? { maxHeight: dropdown.maxHeight }
                            : undefined
                    }
                >
                    <DropdownLists lists={node.lists ?? []} />
                </MenuContent>
            </Menu>
        </div>
    )
}

function DropdownLists({
    lists,
}: {
    lists: Array<Array<ActionNode | ActionGroupNode>>
}) {
    return (
        <>
            {lists.map((items, listIndex) => (
                <MenuGroup key={listIndex} className="fi-dropdown-list">
                    {items.map((item, index) =>
                        item.kind === 'group' ? (
                            <DropdownSubmenu
                                key={item.key ?? index}
                                node={item}
                            />
                        ) : (
                            <DropdownItem key={item.key ?? index} node={item} />
                        ),
                    )}
                </MenuGroup>
            ))}
        </>
    )
}

/**
 * An action in a dropdown, as a menu item with the dropdown item markup. Its click runs from the menu's
 * selection, so the keyboard runs it too.
 */
function DropdownItem({ node }: { node: ActionNode }) {
    const onClick = useActionClick(node)
    const isLink = Boolean(node.url) && !node.shouldPostToUrl

    return (
        <MenuItem
            className={node.attributes.class ?? 'fi-dropdown-list-item'}
            style={parseStyle(node.attributes.style)}
            title={isFilled(node.tooltip) ? plainText(node.tooltip) : undefined}
            disabled={node.isDisabled}
            render={
                isLink ? (
                    <a
                        href={node.url ?? undefined}
                        target={
                            node.shouldOpenUrlInNewTab ? '_blank' : undefined
                        }
                        rel={
                            node.shouldOpenUrlInNewTab
                                ? 'noopener noreferrer'
                                : undefined
                        }
                    />
                ) : undefined
            }
            onSelect={(event: Event) => onClick(event)}
        >
            <ActionContent node={node} />
        </MenuItem>
    )
}

/**
 * A group in a dropdown with a dropdown of its own, as a submenu.
 */
function DropdownSubmenu({ node }: { node: ActionGroupNode }) {
    if (node.layout !== 'dropdown' || !node.trigger || !node.dropdown) {
        return (
            <>
                {(node.actions ?? []).map((item, index) =>
                    item.kind === 'group' ? null : (
                        <DropdownItem key={item.key ?? index} node={item} />
                    ),
                )}
            </>
        )
    }

    return (
        <MenuSub>
            <MenuSubTrigger
                className={
                    node.trigger.attributes.class ?? 'fi-dropdown-list-item'
                }
            >
                <ActionContent node={node.trigger} />
            </MenuSubTrigger>
            <MenuSubContent
                sideOffset={node.dropdown.offset}
                className={node.dropdown.panelClass ?? 'fi-dropdown-panel'}
            >
                <DropdownLists lists={node.lists ?? []} />
            </MenuSubContent>
        </MenuSub>
    )
}

/**
 * Renders the `Actions` schema component with the same markup as `Actions::toEmbeddedHtml()`.
 */
export function Actions({ node }: FilamentComponentProps) {
    const props = node.props
    const actions = node.schemas?.default?.components ?? []

    return (
        <div
            id={props.id ?? undefined}
            className={classNames(
                'fi-sc-actions',
                props.verticalAlignment
                    ? `fi-vertical-align-${props.verticalAlignment}`
                    : null,
            )}
        >
            {isFilled(props.label) && (
                <div className="fi-sc-actions-label-ctn">
                    <div
                        className="fi-sc-actions-label"
                        {...textProps(props.label)}
                    />
                </div>
            )}

            {actions.length > 0 && (
                <div
                    className={classNames('fi-ac', {
                        'fi-width-full': props.isFullWidth,
                        [`fi-align-${props.alignment}`]:
                            !props.isFullWidth && Boolean(props.alignment),
                    })}
                >
                    {actions.map((action, index) => (
                        <Action key={action.key ?? index} node={action} />
                    ))}
                </div>
            )}
        </div>
    )
}

export const actionComponents = {
    // An action's view is one of the Blade components it renders with; `kind` tells it from a group.
    'filament::components.badge': Action,
    'filament::components.button.group': Action,
    'filament::components.button.index': Action,
    'filament::components.dropdown.list.item': Action,
    'filament::components.icon-button': Action,
    'filament::components.link': Action,
    'filament-schemas::components.actions': Actions,
}
