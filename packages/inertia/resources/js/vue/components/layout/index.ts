import ChildSchema from '../ChildSchema.vue'
import Callout from './Callout.vue'
import EmptyState from './EmptyState.vue'
import Fieldset from './Fieldset.vue'
import Flex from './Flex.vue'
import Form from './Form.vue'
import FusedGroup from './FusedGroup.vue'
import Grid from './Grid.vue'
import Html from './Html.vue'
import RenderHook from './RenderHook.vue'
import SchemaIcon from './SchemaIcon.vue'
import SchemaImage from './SchemaImage.vue'
import Section from './Section.vue'
import Tabs from './Tabs.vue'
import Text from './Text.vue'
import UnorderedList from './UnorderedList.vue'
import Wizard from './Wizard.vue'
import WizardStep from './WizardStep.vue'

export const layoutComponents = {
    'Filament\\Schemas\\Components\\EmbeddedSchema': Grid,
    'filament-schemas::components.callout': Callout,
    'filament-schemas::components.empty-state': EmptyState,
    'filament-schemas::components.fieldset': Fieldset,
    'filament-schemas::components.flex': Flex,
    'filament-schemas::components.fused-group': FusedGroup,
    'filament-schemas::components.image': SchemaImage,
    'filament-schemas::components.unordered-list': UnorderedList,
    'filament-schemas::components.wizard': Wizard,
    'filament-schemas::components.wizard.step': WizardStep,
    'filament-schemas::components.form': Form,
    // `Group` has no view of its own: its embedded HTML is overridden with the `Grid` view's name.
    'filament-schemas::components.grid': Grid,
    'filament-schemas::components.section': Section,
    'filament-schemas::components.tabs': Tabs,
    // A tab rendered on its own (outside `Tabs`): its content.
    'filament-schemas::components.tabs.tab': ChildSchema,
    'filament-schemas::components.text': Text,
    'Filament\\Schemas\\Components\\Icon': SchemaIcon,
    'Filament\\Schemas\\Components\\RenderHook': RenderHook,
    'Filament\\Schemas\\Components\\Html': Html,
}
