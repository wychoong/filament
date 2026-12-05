import { useEffect, useRef, type RefObject } from 'react'

type SortableOptions = {
    /** Whether dragging is turned on. */
    isEnabled: boolean
    /** The attribute holding each item's key, read in the new order when a drag ends. */
    itemAttribute: string
    /** A selector for the items that can be dragged (by default, every child holding the key attribute). */
    draggable?: string
    /** A selector for the handle an item is dragged by (by default, the whole item). */
    handle?: string
    /** The animation duration in milliseconds, as `data-sortable-animation-duration` sets it in Blade. */
    animationDuration?: number
    /** Called with the keys in their new order, and the dropped item's key, after an item was dropped in a new place. */
    onReorder: (keys: string[], draggedKey: string | null) => void
}

/**
 * Drag-and-drop reordering of a container's children with SortableJS, the library Filament's Alpine `x-sortable`
 * directive and the JavaScript select use, loaded on demand into its own chunk.
 *
 * React owns the DOM, so SortableJS' move is undone when the drag ends: the dropped item is put back where it was,
 * and the new order of keys is handed to `onReorder()`, which updates the state that React renders from.
 */
export function useSortable(
    containerRef: RefObject<HTMLElement | null>,
    options: SortableOptions,
): void {
    const onReorder = useRef(options.onReorder)
    onReorder.current = options.onReorder

    useEffect(() => {
        const container = containerRef.current

        if (!options.isEnabled || !container) {
            return
        }

        let isCancelled = false
        let sortable: { destroy: () => void } | null = null
        let originalNextSibling: Node | null = null

        void import('sortablejs').then(({ default: Sortable }) => {
            if (isCancelled) {
                return
            }

            sortable = Sortable.create(container, {
                animation: options.animationDuration ?? 150,
                draggable: options.draggable ?? `[${options.itemAttribute}]`,
                handle: options.handle,
                dataIdAttr: options.itemAttribute,
                ghostClass: 'fi-sortable-ghost',
                onStart: (event: { item: HTMLElement }) => {
                    originalNextSibling = event.item.nextSibling
                },
                onEnd: (event: {
                    item: HTMLElement
                    from: HTMLElement
                    oldIndex?: number
                    newIndex?: number
                }) => {
                    const keys = Array.from(
                        container.querySelectorAll(
                            `[${options.itemAttribute}]`,
                        ),
                    )
                        .filter((item) => item.parentElement === container)
                        .map(
                            (item) =>
                                item.getAttribute(options.itemAttribute) ?? '',
                        )

                    event.from.insertBefore(event.item, originalNextSibling)
                    originalNextSibling = null

                    if (event.oldIndex === event.newIndex) {
                        return
                    }

                    onReorder.current(
                        keys,
                        event.item.getAttribute(options.itemAttribute),
                    )
                },
            })
        })

        return () => {
            isCancelled = true
            sortable?.destroy()
        }
    }, [
        options.isEnabled,
        options.itemAttribute,
        options.draggable,
        options.handle,
        options.animationDuration,
        containerRef,
    ])
}
