<script setup lang="ts">
import { MenuGroup } from '@ui-sdk/vue/menu'
import type { ActionGroupNode, ActionNode } from '../../../core/actions.ts'
import DropdownItem from './DropdownItem.vue'
import DropdownSubmenu from './DropdownSubmenu.vue'

defineProps<{ lists: Array<Array<ActionNode | ActionGroupNode>> }>()
</script>

<template>
    <MenuGroup v-for="(items, listIndex) in lists" :key="listIndex" class="fi-dropdown-list">
        <template v-for="(item, index) in items" :key="item.key ?? index">
            <DropdownSubmenu v-if="item.kind === 'group'" :node="item" />
            <DropdownItem v-else :node="item" />
        </template>
    </MenuGroup>
</template>
