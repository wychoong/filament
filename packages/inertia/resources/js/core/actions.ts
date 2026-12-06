import type { router as inertiaRouter } from '@inertiajs/core'
import { matchesKeyBinding } from './http.ts'
import type { MountRequest } from './page-client.ts'
import { isFilled, plainText } from './text.ts'
import type { Text } from './types.ts'

/** An action as `Action::toFrontendArray()` serialises it. */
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

/** An action group as `ActionGroup::toFrontendArray()` serialises it. */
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

/** What a click on an action may ask the page to do. */
export type ActionClickPage = {
    submit: (handler: string) => void
    mountAction: (
        mount: MountRequest,
        opensModal: boolean,
        nestingIndex?: number | null,
    ) => void
    callMountedAction: (args?: Record<string, unknown> | null) => void
    unmountAction: (nestingIndex?: number) => void
}

export const IS_APPLE =
    typeof navigator !== 'undefined' &&
    /mac|iphone|ipad/i.test(navigator.platform)

/**
 * Whether a keyboard event matches one of an action's Mousetrap-style bindings (`mod+s`), as the `x-mousetrap`
 * bindings of the Blade actions do.
 */
export function matchesActionKeyBinding(
    event: KeyboardEvent,
    binding: string,
): boolean {
    return matchesKeyBinding(event, binding, IS_APPLE)
}

/**
 * Listens for an action's key bindings on the document and clicks its element when one is pressed. Returns the
 * function that stops listening.
 */
export function listenToKeyBindings(
    keyBindings: string[],
    getElement: () => HTMLElement | null | undefined,
): () => void {
    if (keyBindings.length === 0) {
        return () => {}
    }

    const listener = (event: KeyboardEvent) => {
        if (
            keyBindings.some((binding) =>
                matchesActionKeyBinding(event, binding),
            )
        ) {
            event.preventDefault()
            getElement()?.click()
        }
    }

    document.addEventListener('keydown', listener)

    return () => document.removeEventListener('keydown', listener)
}

/**
 * What a click on an action does: visit or post to its URL, run its JavaScript, close the modal it is
 * in, run the open action, or open (when it has a modal) or run the action itself. `handleClick` replaces it
 * for actions the browser handles itself (applying table filters); `onClicked` runs after it (closing a menu).
 */
export function performActionClick(
    node: ActionNode,
    {
        page,
        router,
        nestingIndex,
        event,
        handleClick,
        onClicked,
    }: {
        page: ActionClickPage
        router: typeof inertiaRouter
        nestingIndex: number | null
        event?: Event
        handleClick?: () => void
        onClicked?: () => void
    },
): void {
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
        page.unmountAction()
    } else if (node.callsMountedAction) {
        page.callMountedAction(node.arguments)
    } else if (node.mount) {
        page.mountAction(node.mount, node.opensModal, nestingIndex)
    } else if (node.method) {
        page.submit(node.method)
    }

    onClicked?.()
}

/** The `title` of an action's element: its tooltip, or the label of an icon button. */
export function actionTitle(node: ActionNode): string | undefined {
    if (isFilled(node.tooltip)) {
        return plainText(node.tooltip)
    }

    return node.view === 'icon-button' ? plainText(node.label) : undefined
}

/** The class of the Blade component an action renders with, which prefixes its badge container's class. */
export const ACTION_VIEW_CLASSES: Record<ActionNode['view'], string> = {
    button: 'fi-btn',
    link: 'fi-link',
    'icon-button': 'fi-icon-btn',
    badge: 'fi-badge',
    grouped: 'fi-dropdown-list-item',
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
