import Form from './Form.vue'
import Grid from './Grid.vue'
import RenderHook from './RenderHook.vue'
import SchemaIcon from './SchemaIcon.vue'
import Section from './Section.vue'
import Text from './Text.vue'

export const layoutComponents = {
    'Filament\\Schemas\\Components\\EmbeddedSchema': Grid,
    'filament-schemas::components.form': Form,
    // `Group` has no view of its own: its embedded HTML is overridden with the `Grid` view's name.
    'filament-schemas::components.grid': Grid,
    'filament-schemas::components.section': Section,
    'filament-schemas::components.text': Text,
    'Filament\\Schemas\\Components\\Icon': SchemaIcon,
    'Filament\\Schemas\\Components\\RenderHook': RenderHook,
}
