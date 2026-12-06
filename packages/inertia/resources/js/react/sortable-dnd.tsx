import {
    Accessibility,
    KeyboardSensor,
    PointerActivationConstraints,
    PointerSensor,
} from '@dnd-kit/dom'
import { DragDropProvider } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import {
    createContext,
    useContext,
    useId,
    useRef,
    useState,
    type ComponentProps,
    type ReactNode,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { SortableItemState, SortableListProps } from './sortable.tsx'

type ProviderProps = ComponentProps<typeof DragDropProvider>
type BeforeDragStartEvent = Parameters<
    NonNullable<ProviderProps['onBeforeDragStart']>
>[0]
type DragStartEvent = Parameters<NonNullable<ProviderProps['onDragStart']>>[0]
type DragOverEvent = Parameters<NonNullable<ProviderProps['onDragOver']>>[0]
type DragEndEvent = Parameters<NonNullable<ProviderProps['onDragEnd']>>[0]

/**
 * dnd-kit's English usage instructions (Filament has no translation for them), for the keyboard sensor's default
 * keys.
 */
const SCREEN_READER_INSTRUCTIONS =
    'To pick up a draggable item, press space or enter. While dragging, use the arrow keys to move the item. Press space or enter again to drop the item in its new position, or press escape to cancel.'

const VISUALLY_HIDDEN = {
    position: 'fixed',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    margin: -1,
    border: 0,
    padding: 0,
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    clipPath: 'inset(100%)',
    whiteSpace: 'nowrap',
} as const

const sensors: ProviderProps['sensors'] = [
    PointerSensor.configure({
        // A short distance before a drag starts, so a click on the item (or a button in it) stays a click. A
        // constraint keeps state, so each press gets its own.
        activationConstraints: () => [
            new PointerActivationConstraints.Distance({ value: 5 }),
        ],
        // An item dragged by any part of it (a table row or card) starts from its element; any other from its handle,
        // as dnd-kit does by default. The keyboard always starts from the handle.
        activatorElements: (source) => [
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
 * behind React and announces in its own English, while here the handles get their attributes as props and the
 * announcements use Filament's messages, rendered by React.
 */
const plugins: ProviderProps['plugins'] = (defaults) =>
    defaults.filter((plugin) => plugin !== Accessibility)

function replacePlaceholders(
    text: string,
    replacements: Record<string, string | number>,
): string {
    return Object.entries(replacements).reduce(
        (result, [key, value]) => result.replaceAll(`:${key}`, String(value)),
        text,
    )
}

function moveKey(keys: string[], from: number, to: number): string[] {
    const moved = [...keys]
    const [key] = moved.splice(from, 1)
    moved.splice(to, 0, key)

    return moved
}

type ListContext = {
    ids: string[]
    instructionsId: string
    animationDuration: number | null
}

const SortableListContext = createContext<ListContext | null>(null)

/**
 * Where React rendered a dragged item's element: its parent and the node after it, skipping dnd-kit's placeholder.
 */
type RenderedPosition = { element: Element; parent: Node; next: Node | null }

function readRenderedPosition(element: Element): RenderedPosition | null {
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
 * Puts a dropped item's element back where React rendered it. dnd-kit's optimistic sorting moves the dragged element
 * in the DOM during the drag (that is how the other items make room); after the drop the new order goes to React,
 * which moves the element itself, so the DOM never keeps an order React's state does not have, whatever the caller
 * does with the order. Only the dragged element is ever moved, so putting it back restores React's DOM.
 */
function restoreRenderedPosition({
    element,
    parent,
    next,
}: RenderedPosition): void {
    if (next && next.parentNode !== parent) {
        return
    }

    parent.insertBefore(element, next)
}

export function SortableRoot(props: SortableListProps) {
    const instructionsId = useId()
    const [announcement, setAnnouncement] = useState('')
    const renderedPosition = useRef<RenderedPosition | null>(null)
    const latestProps = useRef(props)
    latestProps.current = props

    const announce = (
        template: string | null | undefined,
        id: string | number,
        index: number,
    ) => {
        const { getLabel, ids } = latestProps.current

        if (!template) {
            return
        }

        setAnnouncement(
            replacePlaceholders(template, {
                label: getLabel ? getLabel(String(id)) : String(id),
                position: index + 1,
                count: ids.length,
            }),
        )
    }

    const onBeforeDragStart = ({
        operation: { source },
    }: BeforeDragStartEvent) => {
        renderedPosition.current = source?.element
            ? readRenderedPosition(source.element)
            : null
    }

    const onDragStart = ({ operation: { source } }: DragStartEvent) => {
        if (source && isSortable(source)) {
            announce(
                latestProps.current.messages?.position,
                source.id,
                source.sortable.index,
            )
        }
    }

    const onDragOver = ({ operation: { source, target } }: DragOverEvent) => {
        if (source && target && isSortable(target)) {
            announce(
                latestProps.current.messages?.position,
                source.id,
                target.sortable.index,
            )
        }
    }

    const onDragEnd = (event: DragEndEvent) => {
        const { source } = event.operation

        if (!source || !isSortable(source)) {
            return
        }

        const { ids, messages, onReorder } = latestProps.current
        const id = String(source.id)

        if (event.canceled) {
            // dnd-kit's optimistic sorting puts the element back itself.
            announce(messages?.position, id, ids.indexOf(id))

            return
        }

        const from = ids.indexOf(id)
        const to = source.sortable.index

        if (from === -1 || from === to || to < 0 || to >= ids.length) {
            return
        }

        const position = renderedPosition.current

        if (position && position.element === source.sortable.element) {
            restoreRenderedPosition(position)
        }

        // Rendered at once, before dnd-kit measures where to animate the dropped item to.
        flushSync(() => onReorder(moveKey(ids, from, to), id))

        // Without a `moved` message, the list announces the move itself (the table once the server has saved it).
        announce(messages?.moved, id, to)
    }

    return (
        <DragDropProvider
            sensors={sensors}
            plugins={plugins}
            onBeforeDragStart={onBeforeDragStart}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
        >
            <SortableListContext.Provider
                value={{
                    ids: props.ids,
                    instructionsId,
                    animationDuration: props.animationDuration ?? null,
                }}
            >
                {props.children}
            </SortableListContext.Provider>
            {createPortal(
                <>
                    <div id={instructionsId} style={{ display: 'none' }}>
                        {SCREEN_READER_INSTRUCTIONS}
                    </div>
                    <div
                        role="status"
                        aria-live="assertive"
                        aria-atomic="true"
                        style={VISUALLY_HIDDEN}
                    >
                        {announcement}
                    </div>
                </>,
                document.body,
            )}
        </DragDropProvider>
    )
}

const DRAGGED_BY_ITEM = { isDraggableByItem: true }
const DRAGGED_BY_HANDLE = { isDraggableByItem: false }

export function SortableItemView({
    id,
    isDisabled,
    isDraggableByItem,
    children,
}: {
    id: string
    isDisabled: boolean
    isDraggableByItem: boolean
    children: (state: SortableItemState) => ReactNode
}) {
    const list = useContext(SortableListContext)!
    const sortable = useSortable({
        id,
        index: list.ids.indexOf(id),
        disabled: isDisabled,
        data: isDraggableByItem ? DRAGGED_BY_ITEM : DRAGGED_BY_HANDLE,
        transition: {
            duration: list.animationDuration ?? 150,
            easing: 'ease',
        },
    })

    const isDragging = sortable.isDragging

    return (
        <>
            {children({
                isEnabled: !isDisabled,
                isDragging,
                itemRef: sortable.ref,
                handleRef: sortable.handleRef,
                handleAttributes: isDisabled
                    ? {}
                    : {
                          role: 'button',
                          tabIndex: 0,
                          'aria-disabled': false,
                          'aria-pressed': isDragging,
                          'aria-roledescription': 'sortable',
                          'aria-describedby': list.instructionsId,
                      },
            })}
        </>
    )
}
