import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from 'react'

/**
 * Filament's translated reordering messages (`:label, position :position of :count`, `:label moved to position
 * :position of :count`), announced to screen readers while an item is picked up, moved and dropped.
 */
export type SortableMessages = {
    position?: string | null
    moved?: string | null
}

export type SortableListProps = {
    /** The keys of the items, in the order they are shown. */
    ids: string[]
    /** Whether dragging is turned on. The chunk is loaded the first time it is. */
    isEnabled: boolean
    /** Called with the keys in their new order, and the dropped item's key, after an item was dropped in a new place. */
    onReorder: (keys: string[], draggedKey: string) => void
    /** The transition duration in milliseconds, as `data-sortable-animation-duration` sets it in Blade. */
    animationDuration?: number | null
    /** An item's name in the screen reader announcements. */
    getLabel?: (id: string) => string
    messages?: SortableMessages
    children: ReactNode
}

/**
 * What an item renders with: the item element's ref, whether it is being dragged, and the handle's ref and attributes
 * (role, tab stop, `aria-*`). dnd-kit listens to the elements given the refs itself: the keyboard picks an item up
 * from its handle, and a pointer drags it by its handle, or by any part of it with `isDraggableByItem`. While an item
 * is dragged, dnd-kit lifts its element into the top layer and moves it and the others in the DOM; after the drop
 * the elements are put back and the new order goes to `onReorder()`, so React renders it (see `sortable-dnd.tsx`).
 */
export type SortableItemState = {
    isEnabled: boolean
    isDragging: boolean
    itemRef: (element: HTMLElement | null) => void
    handleRef: (element: HTMLElement | null) => void
    handleAttributes: Record<string, unknown>
}

const noop = () => {}

const INERT_ITEM: SortableItemState = {
    isEnabled: false,
    isDragging: false,
    itemRef: noop,
    handleRef: noop,
    handleAttributes: {},
}

type SortableModule = typeof import('./sortable-dnd.tsx')

let loadedModule: SortableModule | null = null
let loadingModule: Promise<SortableModule> | null = null

/**
 * dnd-kit (`@dnd-kit/react`, on `@dnd-kit/dom`), loaded on demand into its own chunk the first time a list is
 * sortable. Lists rendered before it arrives render their items without dragging; once it is loaded it is kept, so
 * later lists render with it at once.
 */
function useSortableModule(shouldLoad: boolean): SortableModule | null {
    const [module, setModule] = useState<SortableModule | null>(loadedModule)

    useEffect(() => {
        if (!shouldLoad || module) {
            return
        }

        let isCancelled = false

        loadingModule ??= import('./sortable-dnd.tsx').then((loaded) => {
            loadedModule = loaded

            return loaded
        })

        void loadingModule.then((loaded) => {
            if (!isCancelled) {
                setModule(loaded)
            }
        })

        return () => {
            isCancelled = true
        }
    }, [shouldLoad, module])

    return module
}

const SortableListContext = createContext<{
    module: SortableModule
    isEnabled: boolean
} | null>(null)

/**
 * A list whose items can be reordered by dragging them with a pointer, or with the keyboard (Space or Enter picks the
 * focused handle's item up, the arrow keys move it, Space or Enter drops it, Escape cancels), with screen reader
 * announcements. The order is React state: `onReorder()` receives the new order of keys and the caller renders it.
 */
export function SortableList(props: SortableListProps) {
    const module = useSortableModule(props.isEnabled)

    if (!module) {
        return <>{props.children}</>
    }

    return (
        <SortableListContext.Provider
            value={{ module, isEnabled: props.isEnabled }}
        >
            <module.SortableRoot {...props} />
        </SortableListContext.Provider>
    )
}

/**
 * An item of a `SortableList`, rendered by `children` with the item's sortable state (inert while dragging is off).
 */
export function SortableItem({
    id,
    isDisabled = false,
    isDraggableByItem = false,
    children,
}: {
    id: string
    isDisabled?: boolean
    /** Whether a pointer drags the item by any part of it (a table row or card), not only by its handle. */
    isDraggableByItem?: boolean
    children: (state: SortableItemState) => ReactNode
}) {
    const list = useContext(SortableListContext)

    if (!list) {
        return <>{children(INERT_ITEM)}</>
    }

    return (
        <list.module.SortableItemView
            id={id}
            isDisabled={isDisabled || !list.isEnabled}
            isDraggableByItem={isDraggableByItem}
        >
            {children}
        </list.module.SortableItemView>
    )
}

/**
 * The handle's attributes for a handle that wraps a focusable button: the button is the one focused, so the
 * wrapper must not add a tab stop or a role of its own.
 */
export function withoutTabStop(
    attributes: Record<string, unknown>,
): Record<string, unknown> {
    const { role: _role, tabIndex: _tabIndex, ...rest } = attributes

    return rest
}

/**
 * The handle's attributes for an item that is its own handle and holds buttons (a badge with its delete button):
 * it keeps its tab stop, so the keyboard can pick it up, but takes no `button` role around the buttons inside it.
 */
export function withoutRole(
    attributes: Record<string, unknown>,
): Record<string, unknown> {
    const { role: _role, ...rest } = attributes

    return rest
}
