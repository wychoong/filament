<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'

/** A hidden field, as `Hidden::toEmbeddedHtml()`: an `<input type="hidden">` holding the state. */
const props = defineProps<{ node: ComponentNode }>()

const [value] = useFieldState<unknown>(() => props.node.statePath)
</script>

<template>
    <input
        :id="node.props.id"
        type="hidden"
        class="fi-fo-hidden"
        :value="value === null || value === undefined ? '' : String(value)"
        readonly
    />
</template>
