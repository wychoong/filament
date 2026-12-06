<script setup lang="ts">
import type { ComponentNode } from '../../../core/types.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'

/**
 * Where Filament's date-time picker will be while its chunk loads: a disabled trigger.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <FieldWrapper :node="node">
        <InputWrapper :node="node" class="fi-fo-date-time-picker">
            <div
                aria-busy="true"
                class="fi-async-component fi-async-component-loading"
            >
                <input
                    :id="node.props.id as string"
                    type="text"
                    readonly
                    disabled
                    class="fi-fo-date-time-picker-trigger fi-fo-date-time-picker-display-text-input"
                />
            </div>
        </InputWrapper>
    </FieldWrapper>
</template>
