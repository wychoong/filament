import {
    createContext,
    useContext,
    useEffect,
    useState,
    type CSSProperties,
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
    /** How the items are laid out, which decides how the others make room while one is dragged. */
    strategy?: 'vertical' | 'horizontal' | 'grid'
    /** The transition duration in milliseconds, as `data-sortable-animation-duration` sets it in Blade. */
    animationDuration?: number | null
    /** An item's name in the screen reader announcements. */
    getLabel?: (id: string) => string
    messages?: SortableMessages
    children: ReactNode
}

/**
 * What an item renders with: the item element's ref and style (dnd-kit moves items with a CSS transform that React
 * renders; no DOM node is moved), and the handle's ref, attributes and listeners. Pointer and keyboard listeners
 * are given apart, so an item can be dragged by the whole element while the keyboard picks it up from a focusable
 * handle inside it; dnd-kit's keyboard sensor only starts from the element given the handle ref.
 */
export type SortableItemState = {
    isEnabled: boolean
    isDragging: boolean
    itemRef: (element: HTMLElement | null) => void
    itemStyle: CSSProperties | undefined
    handleRef: (element: HTMLElement | null) => void
    handleAttributes: Record<string, unknown>
    pointerListeners: Record<string, (event: never) => void>
    keyboardListeners: Record<string, (event: never) => void>
}

const noop = () => {}

const INERT_ITEM: SortableItemState = {
    isEnabled: false,
    isDragging: false,
    itemRef: noop,
    itemStyle: undefined,
    handleRef: noop,
    handleAttributes: {},
    pointerListeners: {},
    keyboardListeners: {},
}

type SortableModule = typeof import('./sortable-dnd.tsx')

let loadedModule: SortableModule | null = null
let loadingModule: Promise<SortableModule> | null = null

/**
 * dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`), loaded on demand into its own chunk the first time a list is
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
    children,
}: {
    id: string
    isDisabled?: boolean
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
