<script setup lang="ts">
import { Menu, MenuContent, MenuTrigger } from '@ui-sdk/vue/menu'
import { computed } from 'vue'
import {
    type ActionGroupNode,
    actionTitle,
    parsePlacement,
} from '../../../core/actions.ts'
import { plainText } from '../../../core/text.ts'
import Action from './Action.vue'
import ActionContent from './ActionContent.vue'
import DropdownLists from './DropdownLists.vue'

/**
 * An action group as `ActionGroup::toEmbeddedHtml()` renders it: a dropdown with its trigger and its lists of
 * actions, a button group, or its actions side by side. The dropdown's behaviour (menu roles, focus, arrow keys,
 * typeahead, nested groups as submenus) comes from UI SDK's `Menu`.
 */
const props = defineProps<{ node: ActionGroupNode }>()

const placement = computed(() =>
    parsePlacement(props.node.dropdown?.placement ?? 'bottom-start'),
)
</script>

<template>
    <div v-if="node.layout === 'buttonGroup'" class="fi-btn-group">
        <Action
            v-for="(action, index) in node.actions ?? []"
            :key="action.key ?? index"
            :node="action"
        />
    </div>
    <template v-else-if="node.layout === 'inline' || !node.trigger || !node.dropdown">
        <Action
            v-for="(action, index) in node.actions ?? []"
            :key="action.key ?? index"
            :node="action"
        />
    </template>
    <div v-else :class="node.dropdown.class ?? 'fi-dropdown'">
        <Menu>
            <div class="fi-dropdown-trigger">
                <MenuTrigger
                    type="button"
                    :class="node.trigger.attributes.class ?? undefined"
                    :style="node.trigger.attributes.style ?? undefined"
                    :title="actionTitle(node.trigger)"
                    :aria-label="node.trigger.isLabelHidden ? plainText(node.trigger.label) : undefined"
                >
                    <ActionContent :node="node.trigger" />
                </MenuTrigger>
            </div>

            <MenuContent
                :side="placement.side"
                :align="placement.align"
                :side-offset="node.dropdown.offset"
                :class="node.dropdown.panelClass ?? 'fi-dropdown-panel'"
                :style="node.dropdown.maxHeight ? { maxHeight: node.dropdown.maxHeight } : undefined"
            >
                <DropdownLists :lists="node.lists ?? []" />
            </MenuContent>
        </Menu>
    </div>
</template>
