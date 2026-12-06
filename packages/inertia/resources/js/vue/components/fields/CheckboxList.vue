<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
    areAllValuesSelected,
    type ChoiceOption,
    filterChoiceOptions,
    selectedValues,
    toggleAllValues,
    withValue,
} from '../../../core/choice.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError, useFieldState } from '../../context.ts'
import Action from '../actions/Action.vue'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * A checkbox list, with the markup of `CheckboxList::toEmbeddedHtml()`: an optional search field, "Select all" /
 * "Deselect all" (the component's own actions, run in the browser as Alpine runs them) and the options grid.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [value, setValue] = useFieldState<unknown[] | null>(() => props.node.statePath)
const error = useFieldError(() => props.node.statePath)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const options = computed<ChoiceOption[]>(() => p.value.options ?? [])
const search = ref('')
const debouncedSearch = ref('')
const selected = computed(() => selectedValues(value.value))

let timeout: ReturnType<typeof setTimeout> | null = null

watch(search, (next) => {
    if (timeout) {
        clearTimeout(timeout)
    }

    timeout = setTimeout(() => {
        debouncedSearch.value = next
    }, p.value.searchDebounce ?? 0)
})

onBeforeUnmount(() => {
    if (timeout) {
        clearTimeout(timeout)
    }
})

const visibleOptions = computed(() => filterChoiceOptions(options.value, debouncedSearch.value))
const areAllChecked = computed(() => areAllValuesSelected(selected.value, visibleOptions.value))

const update = (next: string[]) => {
    const previous = value.value

    setValue(next)
    live.onChange(previous)
    live.onBlur()
}
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <div
            role="group"
            :aria-describedby="accessibilityAttributes['aria-describedby']"
            :aria-labelledby="isFilled(p.label) ? `${p.id}-label` : undefined"
            class="fi-fo-checkbox-list"
        >
            <div v-if="p.isSearchable" class="fi-input-wrp fi-fo-checkbox-list-search-input-wrp">
                <div class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                    <Icon :icon="p.searchIcon" class="fi-color-gray fi-text-color-500" />
                </div>
                <div class="fi-input-wrp-content-ctn">
                    <input
                        v-model="search"
                        type="search"
                        :aria-label="plainText(p.searchPrompt)"
                        :placeholder="plainText(p.searchPrompt)"
                        class="fi-input fi-input-has-inline-prefix"
                    />
                </div>
            </div>

            <div v-if="p.selectAllAction && options.length > 0" class="fi-fo-checkbox-list-actions">
                <span>
                    <Action
                        :node="areAllChecked ? p.deselectAllAction : p.selectAllAction"
                        :click-handler="() => update(toggleAllValues(selected, visibleOptions))"
                    />
                </span>
            </div>

            <div
                :class="[p.gridAttributes?.class, 'fi-fo-checkbox-list-options']"
                :style="[p.gridAttributes?.style ?? '', p.isSearchable && visibleOptions.length === 0 ? 'display: none' : '']"
            >
                <div v-for="option in visibleOptions" :key="option.value" class="fi-fo-checkbox-list-option-ctn">
                    <label class="fi-fo-checkbox-list-option">
                        <input
                            v-bind="accessibilityAttributes"
                            type="checkbox"
                            :value="option.value"
                            :checked="selected.includes(option.value)"
                            :disabled="p.isDisabled || option.isDisabled"
                            :class="['fi-checkbox-input', error ? 'fi-invalid' : 'fi-valid']"
                            @change="(event) => update(withValue(selected, option.value, (event.target as HTMLInputElement).checked))"
                        />
                        <div class="fi-fo-checkbox-list-option-text">
                            <TextContent class="fi-fo-checkbox-list-option-label" :text="option.label" />
                            <TextContent
                                v-if="isFilled(option.description)"
                                tag="p"
                                class="fi-fo-checkbox-list-option-description"
                                :text="option.description"
                            />
                        </div>
                    </label>
                </div>
            </div>

            <TextContent
                v-if="p.isSearchable && debouncedSearch && visibleOptions.length === 0"
                tag="div"
                role="status"
                aria-live="polite"
                class="fi-fo-checkbox-list-no-search-results-message"
                :text="p.noSearchResultsMessage"
            />
        </div>
    </FieldWrapper>
</template>
