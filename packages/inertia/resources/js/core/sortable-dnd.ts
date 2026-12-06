// What the React and Vue sortable wrappers share on top of `@dnd-kit/dom`, in their lazy chunks: the sensors (a 5 px
// pointer distance, dragging by the item or its handle, the keyboard), the plugins without dnd-kit's accessibility
// plugin, Filament's screen reader announcements, and putting a dropped element back where the framework rendered it
// before the framework renders the new order.
import {
    Accessibility,
    KeyboardSensor,
    PointerActivationConstraints,
    PointerSensor,
} from '@dnd-kit/dom'
import { isSortable } from '@dnd-kit/dom/sortable'

/**
 * Filament's translated reordering messages (`:label, position :position of :count`, `:label moved to position
 * :position of :count`), announced to screen readers while an item is picked up, moved and dropped.
 */
export type SortableMessages = {
    position?: string | null
    moved?: string | null
}

/** What the wrappers' lists are given, whatever the framework. */
export type SortableListOptions = {
    ids: string[]
    onReorder: (keys: string[], draggedKey: string) => void
    getLabel?: (id: string) => string
    messages?: SortableMessages
}

/**
 * dnd-kit's English usage instructions (Filament has no translation for them), for the keyboard sensor's default
 * keys.
 */
export const SCREEN_READER_INSTRUCTIONS =
    'To pick up a draggable item, press space or enter. While dragging, use the arrow keys to move the item. Press space or enter again to drop the item in its new position, or press escape to cancel.'

/** The style of the visually hidden live region (with units, as Vue does not add them). */
export const VISUALLY_HIDDEN = {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '1px',
    height: '1px',
    margin: '-1px',
    border: '0',
    padding: '0',
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    clipPath: 'inset(100%)',
    whiteSpace: 'nowrap',
} as const

export const sortableSensors = [
    PointerSensor.configure({
        // A short distance before a drag starts, so a click on the item (or a button in it) stays a click. A
        // constraint keeps state, so each press gets its own.
        activationConstraints: () => [
            new PointerActivationConstraints.Distance({ value: 5 }),
        ],
        // An item dragged by any part of it (a table row or card) starts from its element; any other from its handle,
        // as dnd-kit does by default. The keyboard always starts from the handle.
        activatorElements: (source: any) => [
            (source.data as { isDraggableByItem?: boolean } | undefined)
                ?.isDraggableByItem
                ? source.element
                : (source.handle ?? source.element),
        ],
    }),
    KeyboardSensor,
]

/**
 * dnd-kit's accessibility plugin is left out: it writes `role`, `tabindex` and `aria-*` attributes onto the handles
 * behind the framework and announces in its own English, while here the handles get their attributes from the
 * framework and the announcements use Filament's messages.
 */
export const sortablePlugins = (defaults: any[]) =>
    defaults.filter((plugin) => plugin !== Accessibility)

export const DRAGGED_BY_ITEM = { isDraggableByItem: true }
export const DRAGGED_BY_HANDLE = { isDraggableByItem: false }

/** The attributes of an enabled item's handle; a disabled one has none. */
export function sortableHandleAttributes(
    isDisabled: boolean,
    isDragging: boolean,
    instructionsId: string,
): Record<string, unknown> {
    return isDisabled
        ? {}
        : {
              role: 'button',
              tabIndex: 0,
              'aria-disabled': false,
              'aria-pressed': isDragging,
              'aria-roledescription': 'sortable',
              'aria-describedby': instructionsId,
          }
}

export function replacePlaceholders(
    text: string,
    replacements: Record<string, string | number>,
): string {
    return Object.entries(replacements).reduce(
        (result, [key, value]) => result.replaceAll(`:${key}`, String(value)),
        text,
    )
}

export function moveKey(keys: string[], from: number, to: number): string[] {
    const moved = [...keys]
    const [key] = moved.splice(from, 1)
    moved.splice(to, 0, key)

    return moved
}

/**
 * Where the framework rendered a dragged item's element: its parent and the node after it, skipping dnd-kit's
 * placeholder.
 */
export type RenderedPosition = {
    element: Element
    parent: Node
    next: Node | null
}

export function readRenderedPosition(
    element: Element,
): RenderedPosition | null {
    let next = element.nextSibling

    while (
        next instanceof Element &&
        next.hasAttribute('data-dnd-placeholder')
    ) {
        next = next.nextSibling
    }

    return element.parentNode
        ? { element, parent: element.parentNode, next }
        : null
}

/**
 * Puts a dropped item's element back where the framework rendered it. dnd-kit's optimistic sorting moves the dragged
 * element in the DOM during the drag (that is how the other items make room); after the drop the new order goes to
 * the framework, which moves the element itself, so the DOM never keeps an order the framework's state does not have.
 * Only the dragged element is ever moved, so putting it back restores the framework's DOM.
 */
export function restoreRenderedPosition({
    element,
    parent,
    next,
}: RenderedPosition): void {
    if (next && next.parentNode !== parent) {
        return
    }

    parent.insertBefore(element, next)
}

/**
 * The provider's event handlers. `announce()` receives each announcement; `reorder()` runs the list's `onReorder()`
 * and should render the new order before it returns where the framework can (React's `flushSync()`), so dnd-kit
 * animates the drop to the element's new place.
 */
export function createSortableEvents({
    getOptions,
    announce,
    reorder = (run) => run(),
}: {
    getOptions: () => SortableListOptions
    announce: (text: string) => void
    reorder?: (run: () => void) => void
}) {
    let renderedPosition: RenderedPosition | null = null

    const announceMessage = (
        template: string | null | undefined,
        id: string | number,
        index: number,
    ) => {
        const { getLabel, ids } = getOptions()

        if (!template) {
            return
        }

        announce(
            replacePlaceholders(template, {
                label: getLabel ? getLabel(String(id)) : String(id),
                position: index + 1,
                count: ids.length,
            }),
        )
    }

    const isSortableEntity = (entity: any): boolean =>
        Boolean(entity) && isSortable(entity)

    return {
        onBeforeDragStart({ operation: { source } }: any) {
            renderedPosition = source?.element
                ? readRenderedPosition(source.element)
                : null
        },
        onDragStart({ operation: { source } }: any) {
            if (isSortableEntity(source)) {
                announceMessage(
                    getOptions().messages?.position,
                    source.id,
                    source.sortable.index,
                )
            }
        },
        onDragOver({ operation: { source, target } }: any) {
            if (source && isSortableEntity(target)) {
                announceMessage(
                    getOptions().messages?.position,
                    source.id,
                    target.sortable.index,
                )
            }
        },
        onDragEnd(event: any) {
            const { source } = event.operation

            if (!isSortableEntity(source)) {
                return
            }

            const { ids, messages, onReorder } = getOptions()
            const id = String(source.id)

            if (event.canceled) {
                // dnd-kit's optimistic sorting puts the element back itself.
                announceMessage(messages?.position, id, ids.indexOf(id))

                return
            }

            const from = ids.indexOf(id)
            const to = source.sortable.index

            if (from === -1 || from === to || to < 0 || to >= ids.length) {
                return
            }

            const position = renderedPosition

            if (position && position.element === source.sortable.element) {
                restoreRenderedPosition(position)
            }

            reorder(() => onReorder(moveKey(ids, from, to), id))

            // Without a `moved` message, the list announces the move itself (the table once the server has saved it).
            announceMessage(messages?.moved, id, to)
        },
    }
}
