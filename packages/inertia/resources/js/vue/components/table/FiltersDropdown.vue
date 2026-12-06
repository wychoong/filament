<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/vue/popover'
import { ref } from 'vue'
import { isFilled, plainText } from '../../../core/text.ts'
import { usePage } from '../../context.ts'
import Action from '../actions/Action.vue'
import Icon from '../Icon.vue'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'
import type { FiltersNode } from './types.ts'

/**
 * The filters dropdown, whose form is bound to the page's store at the table's filters state path
 * (`tableDeferredFilters` when filters are deferred). Applying sends the form's state as the `filters` query string
 * parameter; resetting removes it.
 */
const props = defineProps<{ filters: FiltersNode }>()

const emit = defineEmits<{ apply: [state: Record<string, unknown> | null] }>()

const page = usePage()
const isOpen = ref(false)

const apply = () => {
    isOpen.value = false
    emit('apply', (page.store.get(props.filters.statePath) as Record<string, unknown>) ?? null)
}

const reset = () => {
    isOpen.value = false
    emit('apply', null)
}
</script>

<template>
    <div class="fi-dropdown fi-ta-filters-dropdown">
        <Popover v-model:open="isOpen">
            <div class="fi-dropdown-trigger">
                <PopoverTrigger
                    type="button"
                    :title="plainText(filters.triggerAction.label)"
                    :aria-label="plainText(filters.triggerAction.label)"
                    :class="filters.triggerAction.attributes.class ?? undefined"
                >
                    <Icon :icon="filters.triggerAction.icon" />
                    <div v-if="isFilled(filters.triggerAction.badge)" class="fi-icon-btn-badge-ctn">
                        <TextContent
                            :class="filters.triggerAction.badgeClass ?? 'fi-badge'"
                            :text="filters.triggerAction.badge"
                        />
                    </div>
                </PopoverTrigger>
            </div>

            <PopoverContent side="bottom" align="end" :side-offset="8" :class="['fi-dropdown-panel', filters.widthClass]">
                <div class="fi-ta-filters">
                    <div class="fi-ta-filters-header">
                        <h2 class="fi-ta-filters-heading">{{ filters.heading }}</h2>
                        <div v-if="filters.resetAction">
                            <Action :node="filters.resetAction" :click-handler="reset" />
                        </div>
                    </div>

                    <Schema :schema="filters.schema" />

                    <div v-if="filters.applyAction" class="fi-ta-filters-actions-ctn">
                        <Action :node="filters.applyAction" :click-handler="apply" />
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    </div>
</template>
