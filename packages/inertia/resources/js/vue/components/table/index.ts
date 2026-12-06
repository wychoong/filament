import ColorColumn from './ColorColumn.vue'
import EmbeddedComponent from './EmbeddedComponent.vue'
import EmbeddedTable from './EmbeddedTable.vue'
import IconColumn from './IconColumn.vue'
import ImageColumn from './ImageColumn.vue'
import LayoutComponent from './LayoutComponent.vue'
import TextColumn from './TextColumn.vue'

export const tableComponents = {
    'Filament\\Schemas\\Components\\EmbeddedTable': EmbeddedTable,
    'filament-schemas::components.livewire': EmbeddedComponent,
    'Filament\\Tables\\Columns\\TextColumn': TextColumn,
    'Filament\\Tables\\Columns\\IconColumn': IconColumn,
    'Filament\\Tables\\Columns\\ImageColumn': ImageColumn,
    'Filament\\Tables\\Columns\\ColorColumn': ColorColumn,
    'Filament\\Tables\\Columns\\Layout\\Grid': LayoutComponent,
    'Filament\\Tables\\Columns\\Layout\\Panel': LayoutComponent,
    'Filament\\Tables\\Columns\\Layout\\Split': LayoutComponent,
    'Filament\\Tables\\Columns\\Layout\\Stack': LayoutComponent,
}
