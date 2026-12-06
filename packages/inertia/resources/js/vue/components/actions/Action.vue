<script setup lang="ts">
import type { ActionGroupNode, ActionNode } from '../../../core/actions.ts'
import type { ComponentNode } from '../../../core/types.ts'
import ActionGroup from './ActionGroup.vue'
import SingleAction from './SingleAction.vue'

/**
 * An action, or an action group (`kind: 'group'`), which uses the same view names for its trigger. Registered under
 * every Blade component an action renders with.
 */
defineProps<{
    node: ComponentNode | ActionNode | ActionGroupNode
    clickHandler?: () => void
    onClicked?: () => void
}>()

defineOptions({ inheritAttrs: false })
</script>

<template>
    <ActionGroup v-if="(node as { kind?: string }).kind === 'group'" :node="node as unknown as ActionGroupNode" />
    <SingleAction
        v-else
        v-bind="$attrs"
        :node="node as unknown as ActionNode"
        :click-handler="clickHandler"
        :on-clicked="onClicked"
    />
</template>
