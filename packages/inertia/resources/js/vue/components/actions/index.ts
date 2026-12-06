import Action from './Action.vue'
import Actions from './Actions.vue'

export const actionComponents = {
    // An action's view is one of the Blade components it renders with; `kind` tells it from a group.
    'filament::components.badge': Action,
    'filament::components.button.group': Action,
    'filament::components.button.index': Action,
    'filament::components.dropdown.list.item': Action,
    'filament::components.icon-button': Action,
    'filament::components.link': Action,
    'filament-schemas::components.actions': Actions,
}
