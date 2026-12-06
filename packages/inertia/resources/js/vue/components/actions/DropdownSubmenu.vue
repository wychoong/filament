<script setup lang="ts">
import { MenuSub, MenuSubContent, MenuSubTrigger } from '@ui-sdk/vue/menu'
import type { ActionGroupNode } from '../../../core/actions.ts'
import ActionContent from './ActionContent.vue'
import DropdownItem from './DropdownItem.vue'
import DropdownLists from './DropdownLists.vue'

/**
 * A group in a dropdown with a dropdown of its own, as a submenu.
 */
defineProps<{ node: ActionGroupNode }>()
</script>

<template>
    <template v-if="node.layout !== 'dropdown' || !node.trigger || !node.dropdown">
        <template v-for="(item, index) in node.actions ?? []" :key="item.key ?? index">
            <DropdownItem v-if="item.kind !== 'group'" :node="item" />
        </template>
    </template>
    <MenuSub v-else>
        <MenuSubTrigger :class="node.trigger.attributes.class ?? 'fi-dropdown-list-item'">
            <ActionContent :node="node.trigger" />
        </MenuSubTrigger>
        <MenuSubContent
            :side-offset="node.dropdown.offset"
            :class="node.dropdown.panelClass ?? 'fi-dropdown-panel'"
        >
            <DropdownLists :lists="node.lists ?? []" />
        </MenuSubContent>
    </MenuSub>
</template>
