import { DragDropProvider } from '@dnd-kit/vue'
import { useSortable } from '@dnd-kit/vue/sortable'
import {
    defineComponent,
    Fragment,
    h,
    inject,
    type InjectionKey,
    type PropType,
    provide,
    reactive,
    ref,
    shallowRef,
    Teleport,
    useId,
} from 'vue'
import {
    createSortableEvents,
    DRAGGED_BY_HANDLE,
    DRAGGED_BY_ITEM,
    SCREEN_READER_INSTRUCTIONS,
    sortableHandleAttributes,
    type SortableMessages,
    sortablePlugins,
    sortableSensors,
    VISUALLY_HIDDEN,
} from '../core/sortable-dnd.ts'

type ListContext = {
    ids: string[]
    instructionsId: string
    animationDuration: number | null
}

const LIST: InjectionKey<ListContext> = Symbol('filament-sortable-dnd-list')

/** A template ref's element: a component's root element, or the element itself. */
function elementOf(target: unknown): HTMLElement | null {
    if (!target) {
        return null
    }

    if (target instanceof HTMLElement) {
        return target
    }

    const root = (target as { $el?: unknown }).$el

    return root instanceof HTMLElement ? root : null
}

/**
 * The provider of a sortable list, with the sensors, plugins and event handlers of `core/sortable-dnd.ts`: after a
 * drop the dragged element is put back where Vue rendered it and the new order goes to `onReorder()`. Vue renders
 * the instructions and an assertive live region, teleported to `<body>`.
 */
export const SortableRoot = defineComponent({
    name: 'SortableRoot',
    props: {
        ids: { type: Array as PropType<string[]>, required: true },
        onReorder: {
            type: Function as PropType<
                (keys: string[], draggedKey: string) => void
            >,
            required: true,
        },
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
    setup(props, { slots }) {
        const instructionsId = `sortable-${useId()}`
        const announcement = ref('')
        const context = reactive<ListContext>({
            get ids() {
                return props.ids
            },
            instructionsId,
            get animationDuration() {
                return props.animationDuration
            },
        })

        provide(LIST, context)

        const events = createSortableEvents({
            getOptions: () => props,
            announce: (text) => {
                announcement.value = text
            },
        })

        return () =>
            h(Fragment, [
                h(
                    DragDropProvider as any,
                    {
                        sensors: sortableSensors,
                        plugins: sortablePlugins,
                        onBeforeDragStart: events.onBeforeDragStart,
                        onDragStart: events.onDragStart,
                        onDragOver: events.onDragOver,
                        onDragEnd: events.onDragEnd,
                    },
                    { default: () => slots.default?.() },
                ),
                h(Teleport, { to: 'body' }, [
                    h(
                        'div',
                        { id: instructionsId, style: { display: 'none' } },
                        SCREEN_READER_INSTRUCTIONS,
                    ),
                    h(
                        'div',
                        {
                            role: 'status',
                            'aria-live': 'assertive',
                            'aria-atomic': 'true',
                            style: VISUALLY_HIDDEN,
                        },
                        announcement.value,
                    ),
                ]),
            ])
    },
})

export const SortableItemView = defineComponent({
    name: 'SortableItemView',
    props: {
        id: { type: String, required: true },
        isDisabled: { type: Boolean, required: true },
        isDraggableByItem: { type: Boolean, required: true },
    },
    setup(props, { slots }) {
        const list = inject(LIST)!
        const element = shallowRef<HTMLElement | null>(null)
        const handle = shallowRef<HTMLElement | null>(null)

        const { isDragging } = useSortable({
            id: () => props.id,
            index: () => list.ids.indexOf(props.id),
            disabled: () => props.isDisabled,
            data: () =>
                props.isDraggableByItem ? DRAGGED_BY_ITEM : DRAGGED_BY_HANDLE,
            transition: () => ({
                duration: list.animationDuration ?? 150,
                easing: 'ease',
            }),
            element,
            handle,
        } as any)

        const itemRef = (target: unknown) => {
            element.value = elementOf(target)
        }

        const handleRef = (target: unknown) => {
            handle.value = elementOf(target)
        }

        return () =>
            slots.default?.({
                isEnabled: !props.isDisabled,
                isDragging: Boolean(isDragging.value),
                itemRef,
                handleRef,
                handleAttributes: sortableHandleAttributes(
                    props.isDisabled,
                    Boolean(isDragging.value),
                    list.instructionsId,
                ),
            })
    },
})
