<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { createSearchDebouncer } from '../../../core/table-client.ts'
import Icon from '../Icon.vue'
import type { TableNode } from './types.ts'

const props = defineProps<{ search: TableNode['search'] }>()

const emit = defineEmits<{ search: [value: string] }>()

const value = ref(props.search.value ?? '')

const debouncer = createSearchDebouncer({
    getDebounce: () => props.search.debounce,
    isOnBlur: () => props.search.isOnBlur,
    onSearch: (nextValue) => emit('search', nextValue),
    initialValue: props.search.value ?? '',
})

// A visit that changes the search elsewhere (such as the browser's back button) updates the field.
watch(
    () => props.search.value,
    (nextValue) => {
        debouncer.reset(nextValue ?? '')
        value.value = nextValue ?? ''
    },
)

onBeforeUnmount(() => debouncer.dispose())

const onInput = (event: Event) => {
    value.value = (event.target as HTMLInputElement).value
    debouncer.onInput(value.value)
}
</script>

<template>
    <div class="fi-ta-search-field">
        <label class="fi-sr-only" for="fi-ta-search-input">{{ search.label }}</label>
        <div class="fi-input-wrp">
            <div class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                <Icon :icon="search.icon" />
            </div>
            <div class="fi-input-wrp-content-ctn">
                <input
                    id="fi-ta-search-input"
                    type="search"
                    autocomplete="off"
                    maxlength="1000"
                    :placeholder="search.placeholder"
                    class="fi-input fi-input-has-inline-prefix"
                    :value="value"
                    @input="onInput"
                    @blur="debouncer.onBlur(value)"
                    @keydown.enter.prevent="debouncer.onEnter(value)"
                />
            </div>
        </div>
    </div>
</template>
