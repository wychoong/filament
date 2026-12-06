<script setup lang="ts">
import { Switch } from '@ui-sdk/vue/switch'
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import Icon from '../Icon.vue'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * The toggle: UI SDK's `Switch` gives the button its `switch` role, keyboard handling and a hidden native input;
 * Filament's classes and inner markup keep its look.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<boolean | null>(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const isOn = computed(() => Boolean(value.value))

const onChange = (checked: boolean) => {
    const previous = value.value

    setValue(checked)
    live.onChange(previous)
    live.onBlur()
}
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-toggle-wrp">
        <template v-if="p.isInline" #labelPrefix>
            <Switch
                v-bind="accessibilityAttributes"
                :id="p.id"
                :checked="isOn"
                :disabled="p.isDisabled"
                :autofocus="p.isAutofocused"
                :class="['fi-toggle', 'fi-fo-toggle', isOn ? p.onClass : p.offClass]"
                @checked-change="onChange"
            >
                <div>
                    <div aria-hidden="true"><Icon :icon="p.offIcon" size="xs" /></div>
                    <div aria-hidden="true"><Icon :icon="p.onIcon" size="xs" /></div>
                </div>
            </Switch>
        </template>
        <Switch
            v-if="!p.isInline"
            v-bind="accessibilityAttributes"
            :id="p.id"
            :checked="isOn"
            :disabled="p.isDisabled"
            :autofocus="p.isAutofocused"
            :class="['fi-toggle', 'fi-fo-toggle', isOn ? p.onClass : p.offClass]"
            @checked-change="onChange"
        >
            <div>
                <div aria-hidden="true"><Icon :icon="p.offIcon" size="xs" /></div>
                <div aria-hidden="true"><Icon :icon="p.onIcon" size="xs" /></div>
            </div>
        </Switch>
    </FieldWrapper>
</template>
