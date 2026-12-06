import CheckboxColumn from './CheckboxColumn.vue'
import ColorColumn from './ColorColumn.vue'
import EmbeddedComponent from './EmbeddedComponent.vue'
import EmbeddedTable from './EmbeddedTable.vue'
import IconColumn from './IconColumn.vue'
import ImageColumn from './ImageColumn.vue'
import LayoutComponent from './LayoutComponent.vue'
import SelectColumn from './SelectColumn.vue'
import TextColumn from './TextColumn.vue'
import TextInputColumn from './TextInputColumn.vue'
import ToggleColumn from './ToggleColumn.vue'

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
    'Filament\\Tables\\Columns\\TextInputColumn': TextInputColumn,
    'Filament\\Tables\\Columns\\SelectColumn': SelectColumn,
    'Filament\\Tables\\Columns\\ToggleColumn': ToggleColumn,
    'Filament\\Tables\\Columns\\CheckboxColumn': CheckboxColumn,
}
