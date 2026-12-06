import {
    type Component,
    computed,
    type ComputedRef,
    defineComponent,
    h,
    inject,
    type InjectionKey,
    type PropType,
    provide,
    shallowRef,
    type SlotsType,
    watchEffect,
} from 'vue'
import type { SortableMessages } from '../core/sortable-dnd.ts'

export type { SortableMessages }

/**
 * What an item renders with, the same as the React wrapper's (`react/sortable.tsx`): function refs for the item
 * element and its handle (`:ref="sortable.itemRef"`; a component's root element is used), whether it is being dragged,
 * and the handle's attributes (role, tab stop, `aria-*`). dnd-kit listens to the elements itself; after a drop the
 * dragged element is put back where Vue rendered it and the new order goes to the list's `reorder` event, so Vue
 * renders it (see `sortable-dnd.ts`).
 */
export type SortableItemState = {
    isEnabled: boolean
    isDragging: boolean
    itemRef: (element: unknown) => void
    handleRef: (element: unknown) => void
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

type SortableModule = { SortableRoot: Component; SortableItemView: Component }

let loadedModule: SortableModule | null = null
let loadingModule: Promise<SortableModule> | null = null

/**
 * dnd-kit (`@dnd-kit/vue`, on `@dnd-kit/dom`), loaded on demand into its own chunk the first time a list is sortable.
 * Lists rendered before it arrives render their items without dragging; once loaded it is kept.
 */
function useSortableModule(shouldLoad: () => boolean) {
    const module = shallowRef<SortableModule | null>(loadedModule)

    watchEffect(() => {
        if (!shouldLoad() || module.value) {
            return
        }

        loadingModule ??= import('./sortable-dnd.ts').then((loaded) => {
            loadedModule = loaded

            return loaded
        })

        void loadingModule.then((loaded) => {
            module.value = loaded
        })
    })

    return module
}

const LIST: InjectionKey<
    ComputedRef<{ module: SortableModule; isEnabled: boolean } | null>
> = Symbol('filament-sortable-list')

/**
 * A list whose items can be reordered by dragging them with a pointer, or with the keyboard (Space or Enter picks the
 * focused handle's item up, the arrow keys move it, Space or Enter drops it, Escape cancels), with screen reader
 * announcements. The order is the caller's state: the `reorder` event receives the new order of keys and the dropped
 * item's key, and the caller renders it.
 */
export const SortableList = defineComponent({
    name: 'SortableList',
    props: {
        ids: { type: Array as PropType<string[]>, required: true },
        isEnabled: { type: Boolean, required: true },
        animationDuration: {
            type: Number as PropType<number | null>,
            default: null,
        },
        getLabel: {
            type: Function as PropType<(id: string) => string>,
            default: undefined,
        },
        messages: {
            type: Object as PropType<SortableMessages>,
            default: undefined,
        },
    },
    emits: { reorder: (_keys: string[], _draggedKey: string) => true },
    setup(props, { slots, emit }) {
        const module = useSortableModule(() => props.isEnabled)

        provide(
            LIST,
            computed(() =>
                module.value
                    ? { module: module.value, isEnabled: props.isEnabled }
                    : null,
            ),
        )

        return () =>
            module.value
                ? h(
                      module.value.SortableRoot,
                      {
                          ids: props.ids,
                          animationDuration: props.animationDuration,
                          getLabel: props.getLabel,
                          messages: props.messages,
                          onReorder: (keys: string[], draggedKey: string) =>
                              emit('reorder', keys, draggedKey),
                      },
                      slots,
                  )
                : slots.default?.()
    },
})

/**
 * An item of a `SortableList`, rendered by its default slot with the item's sortable state (inert while dragging is
 * off).
 */
export const SortableItem = defineComponent({
    name: 'SortableItem',
    props: {
        id: { type: String, required: true },
        isDisabled: { type: Boolean, default: false },
        /** Whether a pointer drags the item by any part of it (a table row or card), not only by its handle. */
        isDraggableByItem: { type: Boolean, default: false },
    },
    slots: Object as SlotsType<{ default: SortableItemState }>,
    setup(props, { slots }) {
        const list = inject(LIST, null)

        return () => {
            const current = list?.value

            if (!current) {
                return slots.default?.(INERT_ITEM)
            }

            return h(
                current.module.SortableItemView,
                {
                    id: props.id,
                    isDisabled: props.isDisabled || !current.isEnabled,
                    isDraggableByItem: props.isDraggableByItem,
                },
                slots,
            )
        }
    },
})

/**
 * The handle's attributes for a handle that wraps a focusable button: the button is the one focused, so the wrapper
 * must not add a tab stop or a role of its own.
 */
export function withoutTabStop(
    attributes: Record<string, unknown>,
): Record<string, unknown> {
    const { role: _role, tabIndex: _tabIndex, ...rest } = attributes

    return rest
}

/**
 * The handle's attributes for an item that is its own handle and holds buttons (a badge with its delete button): it
 * keeps its tab stop, but takes no `button` role around the buttons inside it.
 */
export function withoutRole(
    attributes: Record<string, unknown>,
): Record<string, unknown> {
    const { role: _role, ...rest } = attributes

    return rest
}
