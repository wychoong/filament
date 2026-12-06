<script setup lang="ts">
import { computed } from 'vue'
import type { EditableCellProps } from '../../../core/editable-cell.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Icon from '../Icon.vue'
import Tooltip from '../Tooltip.vue'
import EditableFeedback from './EditableFeedback.vue'
import { useEditableCell } from './use-editable-cell.ts'

/**
 * A `ToggleColumn` cell with the switch markup of `ToggleColumn::toEmbeddedHtml()`: a `role="switch"` element with the
 * on or off classes and icons, toggled by a click, Enter or Space.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(
    () =>
        props.node.props as EditableCellProps & {
            onClass: string
            offClass: string
            onIcon: string | null
            offIcon: string | null
        },
)
const cell = useEditableCell(() => p.value)
const isOn = computed(() => Boolean(cell.current.value.state))

const toggle = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()

    if (cell.isDisabled.value) {
        return
    }

    cell.clearError()
    void cell.save(!isOn.value)
}
</script>

<template>
    <div
        :class="p.attributes.class ?? undefined"
        :style="p.attributes.style ?? undefined"
    >
        <Tooltip :content="cell.tooltip.value">
            <template #trigger="{ props: triggerProps }">
                <div
                    v-bind="{ ...triggerProps, ...cell.accessibility.value }"
                    role="switch"
                    :aria-checked="isOn ? 'true' : 'false'"
                    :tabindex="p.isDisabled ? -1 : 0"
                    :aria-disabled="cell.isDisabled.value ? 'true' : undefined"
                    :class="['fi-toggle', isOn ? p.onClass : p.offClass]"
                    @click="toggle"
                    @keydown.enter="toggle"
                    @keydown.space="toggle"
                >
                    <div>
                        <div aria-hidden="true">
                            <Icon
                                v-if="p.offIcon"
                                :icon="p.offIcon"
                                size="xs"
                            />
                        </div>
                        <div aria-hidden="true">
                            <Icon v-if="p.onIcon" :icon="p.onIcon" size="xs" />
                        </div>
                    </div>
                </div>
            </template>
        </Tooltip>

        <EditableFeedback
            :state="cell.current.value"
            :error-id="cell.errorId"
        />
    </div>
</template>
