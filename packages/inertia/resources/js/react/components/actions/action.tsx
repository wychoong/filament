import { router } from '@inertiajs/react'
import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import type { Text } from '../../../core/types.ts'
import { usePage } from '../../context.tsx'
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
    view: 'button' | 'link' | 'icon-button' | 'badge'
    label: Text
    isLabelHidden: boolean
    attributes: { class: string | null; style: string | null }
    icon: string | null
    iconSize: string | null
    iconPosition: 'before' | 'after'
    badge: Text
    badgeClass: string | null
    isDisabled: boolean
    url: string | null
    shouldOpenUrlInNewTab: boolean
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
 * Renders an action with the same tag, classes and content as `Action::toHtml()` for the button, link,
 * icon button and badge views.
 */
export function Action({
    node: serialisedNode,
    onClick: handleClick,
}: FilamentComponentProps & {
    /** Replaces what a click does, for actions the browser handles itself, such as applying table filters. */
    onClick?: () => void
}) {
    const node = serialisedNode as unknown as ActionNode
    const {
        submit,
        isSubmitting,
        mountAction,
        callMountedAction,
        unmountAction,
    } = usePage()
    const element = useRef<HTMLElement | null>(null)

    useKeyBindings(node.isDisabled ? [] : node.keyBindings, element)

    const isSubmitButton = Boolean(node.submit)
    const isProcessing =
        (isSubmitButton || node.callsMountedAction) && isSubmitting
    const tag = node.url ? 'a' : 'button'

    const onClick = (event: MouseEvent) => {
        if (node.isDisabled) {
            event.preventDefault()

            return
        }

        if (handleClick) {
            handleClick()

            return
        }

        // A URL of the same site, such as another page of the panel, is visited through Inertia.
        if (
            node.url &&
            !node.shouldOpenUrlInNewTab &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            new URL(node.url, window.location.href).origin ===
                window.location.origin
        ) {
            event.preventDefault()
            router.visit(node.url)

            return
        }

        if (node.jsClickHandler) {
            // The handler is authored by the application developer in PHP, never by end users.
            // eslint-disable-next-line no-new-func
            new Function(node.jsClickHandler)()

            return
        }

        if (node.closesModal) {
            unmountAction()

            return
        }

        if (node.callsMountedAction) {
            callMountedAction(node.arguments)

            return
        }

        if (node.mount) {
            mountAction(node.mount, node.opensModal)

            return
        }

        if (node.method) {
            submit(node.method)
        }
    }

    const label = plainText(node.label)
    const icon = <Icon icon={node.icon} size={node.iconSize ?? 'md'} />

    const viewClass = {
        button: 'fi-btn',
        link: 'fi-link',
        'icon-button': 'fi-icon-btn',
        badge: 'fi-badge',
    }[node.view]

    const badge = isFilled(node.badge) ? (
        <div className={`${viewClass}-badge-ctn`}>
            <span
                className={node.badgeClass ?? 'fi-badge'}
                {...textProps(node.badge)}
            />
        </div>
    ) : null

    const content =
        node.view === 'icon-button' ? (
            <>
                {icon}
                {badge}
            </>
        ) : (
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

    const sharedProps = {
        ref: element as never,
        className: classNames(node.attributes.class, {
            'fi-processing': isProcessing,
        }),
        style: parseStyle(node.attributes.style),
        title:
            node.view === 'icon-button' && !isFilled(node.tooltip)
                ? label
                : isFilled(node.tooltip)
                  ? plainText(node.tooltip)
                  : undefined,
        'aria-label':
            node.view === 'icon-button' || node.isLabelHidden
                ? label
                : undefined,
        'aria-disabled': node.isDisabled || isProcessing ? true : undefined,
        'aria-busy': isProcessing ? true : undefined,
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
                {content}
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
            {content}
        </button>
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
    'filament::components.button.index': Action,
    'filament::components.icon-button': Action,
    'filament::components.link': Action,
    'filament-schemas::components.actions': Actions,
}
