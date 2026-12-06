<script setup lang="ts">
import { computed } from 'vue'
import type { EditableCellProps } from '../../../core/editable-cell.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Tooltip from '../Tooltip.vue'
import EditableFeedback from './EditableFeedback.vue'
import { useEditableCell } from './use-editable-cell.ts'

/** A `CheckboxColumn` cell with the markup of `CheckboxColumn::toEmbeddedHtml()`, saving when it changes. */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props as EditableCellProps)
const cell = useEditableCell(() => p.value)

const onChange = (event: Event) => {
    cell.clearError()
    void cell.save((event.target as HTMLInputElement).checked)
}
</script>

<template>
    <div
        :class="p.attributes.class ?? undefined"
        :style="p.attributes.style ?? undefined"
        @click.stop
    >
        <Tooltip :content="cell.tooltip.value">
            <template #trigger="{ props: triggerProps }">
                <input
                    v-bind="{ ...triggerProps, ...cell.accessibility.value }"
                    type="checkbox"
                    :class="[
                        p.inputAttributes?.class,
                        {
                            'fi-valid': !cell.current.value.error,
                            'fi-invalid': Boolean(cell.current.value.error),
                        },
                    ]"
                    :style="p.inputAttributes?.style ?? undefined"
                    :disabled="cell.isDisabled.value"
                    :checked="Boolean(cell.current.value.state)"
                    @change="onChange"
                />
            </template>
        </Tooltip>

        <EditableFeedback
            :state="cell.current.value"
            :error-id="cell.errorId"
        />
    </div>
</template>
