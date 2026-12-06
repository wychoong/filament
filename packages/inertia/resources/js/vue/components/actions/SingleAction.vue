<script setup lang="ts">
import { computed, mergeProps, ref, useAttrs } from 'vue'
import { type ActionNode, actionTitle } from '../../../core/actions.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import { usePage } from '../../context.ts'
import ActionContent from './ActionContent.vue'
import { useActionClick, useKeyBindings } from './use-action-click.ts'

/**
 * An action with the same tag, classes and content as `Action::toHtml()` for the button, link, icon button, badge
 * and dropdown item views. Other attributes and listeners (a drag handle's) go to its element.
 */
const props = defineProps<{
    node: ActionNode
    /** Replaces what a click does, for actions the browser handles itself, such as applying table filters. */
    clickHandler?: () => void
    /** Runs after a click, such as closing the menu the action is in. */
    onClicked?: () => void
}>()

defineOptions({ inheritAttrs: false })

const page = usePage()
const element = ref<HTMLElement | null>(null)
const click = useActionClick(
    () => props.node,
    () => props.clickHandler,
    () => props.onClicked,
)

useKeyBindings(() => (props.node.isDisabled ? [] : props.node.keyBindings), element)

const isSubmitButton = computed(() => Boolean(props.node.submit))
const isProcessing = computed(
    () => (isSubmitButton.value || props.node.callsMountedAction) && page.isSubmitting,
)
const tag = computed(() => (props.node.url && !props.node.shouldPostToUrl ? 'a' : 'button'))
const label = computed(() => plainText(props.node.label))

const shared = computed(() => ({
    class: [props.node.attributes.class, { 'fi-processing': isProcessing.value }],
    style: props.node.attributes.style ?? undefined,
    title: actionTitle(props.node),
    'aria-label':
        props.node.view === 'icon-button' || props.node.isLabelHidden ? label.value : undefined,
    'aria-disabled': props.node.isDisabled || isProcessing.value ? true : undefined,
    'aria-busy': isProcessing.value ? true : undefined,
    role: props.node.view === 'grouped' ? 'menuitem' : undefined,
}))

const attrs = useAttrs()

const elementAttributes = computed(() => mergeProps(shared.value, attrs))

defineExpose({ element })
</script>

<template>
    <a
        v-if="tag === 'a'"
        v-bind="elementAttributes"
        ref="element"
        :href="node.url ?? undefined"
        :target="node.shouldOpenUrlInNewTab ? '_blank' : undefined"
        :rel="node.shouldOpenUrlInNewTab ? 'noopener noreferrer' : undefined"
        @click="click"
    >
        <ActionContent :node="node" />
    </a>
    <button
        v-else
        v-bind="elementAttributes"
        ref="element"
        :type="isSubmitButton ? 'submit' : 'button'"
        :form="node.formId ?? undefined"
        :disabled="node.isDisabled && !isFilled(node.tooltip)"
        @click="click"
    >
        <ActionContent :node="node" />
    </button>
</template>
