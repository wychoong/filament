<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/vue/popover'
import { ref } from 'vue'
import {
    type GroupingNode,
    groupingValue,
} from '../../../core/table-structure.ts'
import { plainText } from '../../../core/text.ts'
import Icon from '../Icon.vue'
import GroupingSettingsFields from './GroupingSettingsFields.vue'

/**
 * The grouping settings (`generateGroupingSettingsHtml()`): a dropdown with the group and direction selects, and the
 * same selects inline on desktop unless they are kept in the dropdown. Choosing emits the `group` query string value
 * (`status:desc`, or `none`).
 */
defineProps<{ grouping: GroupingNode }>()

const emit = defineEmits<{ change: [value: string] }>()

const isOpen = ref(false)

const change = (group: string, direction: string) =>
    emit('change', groupingValue(group, direction))
</script>

<template>
    <div class="fi-ta-grouping-settings">
        <div
            :class="[
                'fi-dropdown',
                { 'sm:fi-hidden': !grouping.isInDropdownOnDesktop },
            ]"
        >
            <Popover v-model:open="isOpen">
                <div class="fi-dropdown-trigger">
                    <PopoverTrigger
                        type="button"
                        :title="plainText(grouping.triggerAction.label)"
                        :aria-label="plainText(grouping.triggerAction.label)"
                        :class="
                            grouping.triggerAction.attributes?.class ??
                            undefined
                        "
                    >
                        <Icon :icon="grouping.triggerAction.icon" />
                    </PopoverTrigger>
                </div>
                <PopoverContent
                    side="bottom"
                    align="start"
                    :side-offset="8"
                    class="fi-dropdown-panel fi-width-xs"
                >
                    <GroupingSettingsFields
                        :grouping="grouping"
                        :is-inline="false"
                        @change="change"
                    />
                </PopoverContent>
            </Popover>
        </div>

        <GroupingSettingsFields
            v-if="!grouping.isInDropdownOnDesktop"
            :grouping="grouping"
            :is-inline="true"
            @change="change"
        />
    </div>
</template>
