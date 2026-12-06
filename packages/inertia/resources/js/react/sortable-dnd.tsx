import { DragDropProvider } from '@dnd-kit/react'
import { useSortable } from '@dnd-kit/react/sortable'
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
import {
    createSortableEvents,
    DRAGGED_BY_HANDLE,
    DRAGGED_BY_ITEM,
    SCREEN_READER_INSTRUCTIONS,
    sortableHandleAttributes,
    sortablePlugins,
    sortableSensors,
    VISUALLY_HIDDEN,
} from '../core/sortable-dnd.ts'
import type { SortableItemState, SortableListProps } from './sortable.tsx'

type ProviderProps = ComponentProps<typeof DragDropProvider>

type ListContext = {
    ids: string[]
    instructionsId: string
    animationDuration: number | null
}

const SortableListContext = createContext<ListContext | null>(null)

/**
 * The provider of a sortable list, with the sensors, plugins and event handlers of `core/sortable-dnd.ts`: after a
 * drop the dragged element is put back where React rendered it and the new order is rendered at once with
 * `flushSync()`, before dnd-kit measures where to animate the dropped item to. React renders the instructions and an
 * assertive live region in a portal on `<body>`.
 */
export function SortableRoot(props: SortableListProps) {
    const instructionsId = useId()
    const [announcement, setAnnouncement] = useState('')
    const latestProps = useRef(props)
    latestProps.current = props

    const [events] = useState(() =>
        createSortableEvents({
            getOptions: () => latestProps.current,
            announce: setAnnouncement,
            reorder: (run) => flushSync(run),
        }),
    )

    return (
        <DragDropProvider
            sensors={sortableSensors as ProviderProps['sensors']}
            plugins={sortablePlugins as ProviderProps['plugins']}
            onBeforeDragStart={events.onBeforeDragStart}
            onDragStart={events.onDragStart}
            onDragOver={events.onDragOver}
            onDragEnd={events.onDragEnd}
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

    return (
        <>
            {children({
                isEnabled: !isDisabled,
                isDragging: sortable.isDragging,
                itemRef: sortable.ref,
                handleRef: sortable.handleRef,
                handleAttributes: sortableHandleAttributes(
                    isDisabled,
                    sortable.isDragging,
                    list.instructionsId,
                ),
            })}
        </>
    )
}
