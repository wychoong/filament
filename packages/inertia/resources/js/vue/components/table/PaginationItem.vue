<script setup lang="ts">
import Icon from '../Icon.vue'

withDefaults(
    defineProps<{
        label?: string
        ariaLabel?: string
        icon?: string | null
        rel?: string
        isActive?: boolean
        isDisabled?: boolean
    }>(),
    { label: undefined, ariaLabel: undefined, icon: undefined, rel: undefined, isActive: false, isDisabled: false },
)

const emit = defineEmits<{ click: [] }>()
</script>

<template>
    <li :class="['fi-pagination-item', { 'fi-disabled': isDisabled, 'fi-active': isActive }]">
        <button
            type="button"
            :rel="rel"
            :aria-label="ariaLabel"
            :aria-current="isActive ? 'page' : undefined"
            :aria-hidden="isDisabled ? true : undefined"
            :disabled="isDisabled"
            class="fi-pagination-item-btn"
            @click="emit('click')"
        >
            <Icon v-if="icon" :icon="icon" />
            <span v-if="label !== undefined" class="fi-pagination-item-label">{{ label }}</span>
        </button>
    </li>
</template>
