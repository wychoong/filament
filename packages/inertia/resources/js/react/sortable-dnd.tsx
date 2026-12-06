import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type Announcements,
    type DragEndEvent,
} from '@dnd-kit/core'
import {
    arrayMove,
    horizontalListSortingStrategy,
    rectSortingStrategy,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { createContext, useContext, type ReactNode } from 'react'
import type { SortableItemState, SortableListProps } from './sortable.tsx'

const strategies = {
    vertical: verticalListSortingStrategy,
    horizontal: horizontalListSortingStrategy,
    grid: rectSortingStrategy,
}

function replacePlaceholders(
    text: string,
    replacements: Record<string, string | number>,
): string {
    return Object.entries(replacements).reduce(
        (result, [key, value]) => result.replaceAll(`:${key}`, String(value)),
        text,
    )
}

/**
 * The announcements dnd-kit makes while an item is picked up, moved, dropped or put back, with Filament's translated
 * messages where the field or table has them (dnd-kit's own English ones otherwise).
 */
function makeAnnouncements({
    ids,
    getLabel,
    messages,
}: SortableListProps): Announcements | undefined {
    const position = messages?.position
    const moved = messages?.moved

    if (!position) {
        return undefined
    }

    const label = (id: string | number) =>
        getLabel ? getLabel(String(id)) : String(id)
    const describe = (template: string, id: string | number, index: number) =>
        replacePlaceholders(template, {
            label: label(id),
            position: index + 1,
            count: ids.length,
        })

    return {
        onDragStart: ({ active }) =>
            describe(position, active.id, ids.indexOf(String(active.id))),
        onDragOver: ({ active, over }) =>
            over
                ? describe(position, active.id, ids.indexOf(String(over.id)))
                : undefined,
        // Without a `moved` message, the list announces the move itself (once the server has saved it).
        onDragEnd: ({ active, over }) =>
            moved
                ? describe(
                      moved,
                      active.id,
                      ids.indexOf(String((over ?? active).id)),
                  )
                : undefined,
        onDragCancel: ({ active }) =>
            describe(position, active.id, ids.indexOf(String(active.id))),
    }
}

export function SortableRoot(props: SortableListProps) {
    const sensors = useSensors(
        // A short distance first, so a click on the item (or a button in it) is still a click.
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    )

    const onDragEnd = ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) {
            return
        }

        const from = props.ids.indexOf(String(active.id))
        const to = props.ids.indexOf(String(over.id))

        if (from === -1 || to === -1) {
            return
        }

        props.onReorder(arrayMove(props.ids, from, to), String(active.id))
    }

    const announcements = makeAnnouncements(props)

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
            accessibility={announcements ? { announcements } : undefined}
        >
            <SortableContext
                items={props.ids}
                strategy={strategies[props.strategy ?? 'vertical']}
                disabled={!props.isEnabled}
            >
                <AnimationDurationContext.Provider
                    value={props.animationDuration ?? null}
                >
                    {props.children}
                </AnimationDurationContext.Provider>
            </SortableContext>
        </DndContext>
    )
}

const AnimationDurationContext = createContext<number | null>(null)

function splitListeners(listeners: Record<string, unknown> | undefined) {
    const pointerListeners: Record<string, (event: never) => void> = {}
    const keyboardListeners: Record<string, (event: never) => void> = {}

    for (const [name, listener] of Object.entries(listeners ?? {})) {
        ;(name.startsWith('onKey') ? keyboardListeners : pointerListeners)[
            name
        ] = listener as (event: never) => void
    }

    return { pointerListeners, keyboardListeners }
}

export function SortableItemView({
    id,
    isDisabled,
    children,
}: {
    id: string
    isDisabled: boolean
    children: (state: SortableItemState) => ReactNode
}) {
    const animationDuration = useContext(AnimationDurationContext)
    const sortable = useSortable({
        id,
        disabled: isDisabled,
        transition: {
            duration: animationDuration ?? 150,
            easing: 'ease',
        },
    })

    const { pointerListeners, keyboardListeners } = splitListeners(
        isDisabled ? undefined : sortable.listeners,
    )

    return (
        <>
            {children({
                isEnabled: !isDisabled,
                isDragging: sortable.isDragging,
                itemRef: sortable.setNodeRef,
                itemStyle:
                    sortable.transform || sortable.transition
                        ? {
                              transform: CSS.Translate.toString(
                                  sortable.transform,
                              ),
                              transition: sortable.transition,
                              ...(sortable.isDragging
                                  ? { position: 'relative', zIndex: 10 }
                                  : {}),
                          }
                        : undefined,
                handleRef: sortable.setActivatorNodeRef,
                handleAttributes: isDisabled
                    ? {}
                    : (sortable.attributes as unknown as Record<
                          string,
                          unknown
                      >),
                pointerListeners,
                keyboardListeners,
            })}
        </>
    )
}
