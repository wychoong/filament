<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import Action from '../actions/Action.vue'
import Tooltip from '../Tooltip.vue'
import type { ClientActionHandlers } from './field.ts'

/**
 * A prefix or suffix action. Built-in actions that only act in the browser (`clientAction`: copy, show or hide the
 * password) run here; every other action is opened or run through the page's action endpoint like any action.
 */
const props = defineProps<{
    action: ComponentNode & {
        clientAction?: string | null
        copyMessage?: string
        copyMessageDuration?: number
    }
    clientActions?: ClientActionHandlers
}>()

const copyMessage = ref<string | null>(null)
const element = ref<HTMLElement | null>(null)

const clientAction = computed(
    () => props.action.clientAction as 'copy' | 'showPassword' | 'hidePassword' | null | undefined,
)

const onClick = () => {
    const name = clientAction.value

    if (!name) {
        return
    }

    const handler = props.clientActions?.[name]

    if (handler) {
        handler()

        return
    }

    if (name === 'copy') {
        const input = element.value?.closest('.fi-input-wrp')?.querySelector('input')

        window.navigator.clipboard?.writeText(input?.value ?? '').catch(() => {})
        copyMessage.value = props.action.copyMessage ?? ''
        window.setTimeout(() => {
            copyMessage.value = null
        }, props.action.copyMessageDuration ?? 2000)
    }
}
</script>

<template>
    <Action v-if="!clientAction" :node="action" />
    <Tooltip
        v-else
        :content="copyMessage"
        :open="copyMessage !== null"
        :is-always-mounted="clientAction === 'copy'"
    >
        <template #trigger="{ props: triggerProps }">
            <span v-bind="triggerProps" ref="element">
                <Action :node="action" :click-handler="onClick" />
            </span>
        </template>
    </Tooltip>
</template>
