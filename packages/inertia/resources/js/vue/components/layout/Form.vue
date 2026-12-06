<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import { usePage } from '../../context.ts'
import ChildSchema from '../ChildSchema.vue'

/**
 * A form submits to the page's own URL. The server only accepts the submit handler that this `Form` component
 * declares (`livewireSubmitHandler()` in PHP).
 */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()

const onSubmit = () => {
    if (props.node.props.submitHandler) {
        page.submit(props.node.props.submitHandler)
    }
}
</script>

<template>
    <form
        :id="node.props.id ?? undefined"
        class="fi-sc-form"
        novalidate
        @submit.prevent="onSubmit"
    >
        <ChildSchema :node="node" name="header" />
        <ChildSchema :node="node" />
        <ChildSchema :node="node" name="footer" />
    </form>
</template>
