import { router } from '@inertiajs/react'
import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import type { Text } from '../../../core/types.ts'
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

export type ActionNode = {
    type: string
    kind: 'action'
    key: string
    name: string
    view: 'button' | 'link' | 'icon-button' | 'badge' | 'grouped'
    label: Text
    isLabelHidden: boolean
    attributes: { class: string | null; style: string | null }
    icon: string | null
    iconClass?: string | null
    iconSize: string | null
    iconPosition: 'before' | 'after'
    badge: Text
    badgeClass: string | null
    isDisabled: boolean
    url: string | null
    shouldOpenUrlInNewTab: boolean
    shouldPostToUrl?: boolean
    submit: string | null
    formId: string | null
    method: string | null
    mount: {
        name: string
        arguments: Record<string, unknown>
        context: Record<string, unknown>
    } | null
    callsMountedAction: boolean
    arguments: Record<string, unknown> | null
    closesModal: boolean
    opensModal: boolean
    jsClickHandler: string | null
    keyBindings: string[]
    tooltip: Text
}

/**
 * Whether a keyboard event matches a Mousetrap-style binding such as `mod+s` or `mod+shift+s`, as the
 * `x-mousetrap` bindings of the Blade actions do.
 */
export function matchesKeyBinding(
    event: KeyboardEvent,
    binding: string,
): boolean {
    const keys = binding.toLowerCase().split('+')
    const key = keys.pop()
    const isMac = /mac|iphone|ipad/i.test(navigator.platform)

    const modifiers = {
        ctrl: keys.includes('ctrl') || (keys.includes('mod') && !isMac),
        meta:
            keys.includes('meta') ||
            keys.includes('command') ||
            (keys.includes('mod') && isMac),
        shift: keys.includes('shift'),
        alt: keys.includes('alt') || keys.includes('option'),
    }

    return (
        event.key.toLowerCase() === key &&
        event.ctrlKey === modifiers.ctrl &&
        event.metaKey === modifiers.meta &&
        event.shiftKey === modifiers.shift &&
        event.altKey === modifiers.alt
    )
}

function useKeyBindings(
    keyBindings: string[],
    element: RefObject<HTMLElement | null>,
): void {
    useEffect(() => {
        if (keyBindings.length === 0) {
            return
        }

        const listener = (event: KeyboardEvent) => {
            if (
                keyBindings.some((binding) => matchesKeyBinding(event, binding))
            ) {
                event.preventDefault()
                element.current?.click()
            }
        }

        document.addEventListener('keydown', listener)

        return () => document.removeEventListener('keydown', listener)
    }, [keyBindings.join(','), element])
}

/**
 * What a click on an action does: visit or post to its URL, run its JavaScript, close the modal it is
 * in, run the open action, or open (when it has a modal) or run the action itself.
 */
export function useActionClick(
    node: ActionNode,
    handleClick?: () => void,
    onClicked?: () => void,
): (event?: MouseEvent | Event) => void {
    const { submit, mountAction, callMountedAction, unmountAction } = usePage()
    const nestingIndex = useModalLevel()

    return (event?: MouseEvent | Event) => {
        if (node.isDisabled) {
            event?.preventDefault()

            return
        }

        if (handleClick) {
            handleClick()
            onClicked?.()

            return
        }

        const mouseEvent = event as MouseEvent | undefined

        // Some URLs, such as signing out, are posted to.
        if (node.url && node.shouldPostToUrl) {
            event?.preventDefault()
            router.post(node.url)
            onClicked?.()

            return
        }

        // A URL of the same site, such as another page of the panel, is visited through Inertia.
        if (
            node.url &&
            !node.shouldOpenUrlInNewTab &&
            !mouseEvent?.metaKey &&
            !mouseEvent?.ctrlKey &&
            !mouseEvent?.shiftKey &&
            new URL(node.url, window.location.href).origin ===
                window.location.origin
        ) {
            event?.preventDefault()
            router.visit(node.url)
            onClicked?.()

            return
        }

        if (node.url) {
            onClicked?.()

            return
        }

        if (node.jsClickHandler) {
            // The handler is authored by the application developer in PHP, never by end users.
            // eslint-disable-next-line no-new-func
            new Function(node.jsClickHandler)()
        } else if (node.closesModal) {
            unmountAction()
        } else if (node.callsMountedAction) {
            callMountedAction(node.arguments)
        } else if (node.mount) {
            mountAction(node.mount, node.opensModal, nestingIndex)
        } else if (node.method) {
            submit(node.method)
        }

        onClicked?.()
    }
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

    const viewClass = {
        button: 'fi-btn',
        link: 'fi-link',
        'icon-button': 'fi-icon-btn',
        badge: 'fi-badge',
        grouped: 'fi-dropdown-list-item',
    }[node.view]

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

function getActionTitle(node: ActionNode): string | undefined {
    if (isFilled(node.tooltip)) {
        return plainText(node.tooltip)
    }

    return node.view === 'icon-button' ? plainText(node.label) : undefined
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
        title: getActionTitle(node),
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

export type ActionGroupNode = {
    type: string
    kind: 'group'
    key: string
    layout: 'dropdown' | 'buttonGroup' | 'inline'
    actions?: Array<ActionNode | ActionGroupNode>
    trigger?: ActionNode
    dropdown?: {
        class: string | null
        panelClass: string | null
        maxHeight: string | null
        placement: string
        offset: number
        shouldFlip: boolean
    }
    lists?: Array<Array<ActionNode | ActionGroupNode>>
}

/**
 * Filament's dropdown placements (`bottom-start`, `right-top`…) as a side and an alignment.
 */
export function parsePlacement(placement: string): {
    side: 'top' | 'right' | 'bottom' | 'left'
    align: 'start' | 'center' | 'end'
} {
    const [side, alignment] = placement.split('-')

    return {
        side: (['top', 'right', 'bottom', 'left'].includes(side)
            ? side
            : 'bottom') as 'top' | 'right' | 'bottom' | 'left',
        align:
            alignment === 'start' || alignment === 'top'
                ? 'start'
                : alignment === 'end' || alignment === 'bottom'
                  ? 'end'
                  : 'center',
    }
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
                        title={getActionTitle(trigger)}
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
