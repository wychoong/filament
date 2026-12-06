import { defineComponent, h, type Component } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import ColorColumn from '../table/ColorColumn.vue'
import IconColumn from '../table/IconColumn.vue'
import ImageColumn from '../table/ImageColumn.vue'
import TextColumn from '../table/TextColumn.vue'
import CodeEntry from './CodeEntry.vue'
import KeyValueEntry from './KeyValueEntry.vue'
import RepeatableEntry from './RepeatableEntry.vue'
import SharedEntry from './SharedEntry.vue'

/** An entry rendered with a table column's component, which its content shares. */
function sharedEntry(name: string, content: Component): Component {
    return defineComponent({
        name,
        props: { node: { type: Object as () => ComponentNode, required: true } },
        setup: (props) => () => h(SharedEntry, { node: props.node, content }),
    })
}

export const entryComponents = {
    // Entries without a `$view` are keyed by the class whose embedded HTML renders them.
    'Filament\\Infolists\\Components\\TextEntry': sharedEntry('TextEntry', TextColumn),
    'Filament\\Infolists\\Components\\IconEntry': sharedEntry('IconEntry', IconColumn),
    'Filament\\Infolists\\Components\\ImageEntry': sharedEntry('ImageEntry', ImageColumn),
    'Filament\\Infolists\\Components\\ColorEntry': sharedEntry('ColorEntry', ColorColumn),
    'Filament\\Infolists\\Components\\KeyValueEntry': KeyValueEntry,
    'Filament\\Infolists\\Components\\CodeEntry': CodeEntry,
    'Filament\\Infolists\\Components\\RepeatableEntry': RepeatableEntry,
}
