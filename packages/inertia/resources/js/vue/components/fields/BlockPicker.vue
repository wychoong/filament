<script setup lang="ts">
import { Popover, PopoverContent } from '@ui-sdk/vue/popover'
import { computed, ref } from 'vue'
import type { ActionNode } from '../../../core/actions.ts'
import {
    blockPickerAlign,
    blockPickerGroups,
    type BlockPickerNode,
} from '../../../core/items.ts'
import Action from '../actions/Action.vue'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import { useRunItemAction } from './use-item-action.ts'

/**
 * A block picker, with the markup of `Builder::generateBlockPickerHtml()`: the add action as the trigger of a dropdown
 * (UI SDK popover) listing the blocks (in groups, searchable); choosing one runs the add action with its name.
 */
const props = defineProps<{
    trigger: ActionNode
    picker: BlockPickerNode
    alignment?: string | null
    afterItem?: string
}>()

const runItemAction = useRunItemAction()
const isOpen = ref(false)
const triggerElement = ref<HTMLDivElement | null>(null)
const search = ref('')
const picked = computed(() =>
    blockPickerGroups(props.picker.blocks, search.value),
)

function choose(name: string): void {
    isOpen.value = false
    runItemAction(props.trigger, {
        block: name,
        ...(props.afterItem ? { afterItem: props.afterItem } : {}),
    })
}
</script>

<template>
    <div
        :class="[
            'fi-dropdown',
            'fi-fo-builder-block-picker',
            alignment ? `fi-align-${alignment}` : null,
        ]"
    >
        <Popover v-model:open="isOpen">
            <div ref="triggerElement" class="fi-dropdown-trigger">
                <Action
                    :node="trigger"
                    :click-handler="() => (isOpen = !isOpen)"
                />
            </div>

            <PopoverContent
                v-if="picker.blocks.length > 0"
                side="bottom"
                :align="blockPickerAlign(alignment)"
                :side-offset="8"
                :anchor="triggerElement"
                :class="['fi-dropdown-panel', picker.widthClass]"
            >
                <div class="fi-dropdown-list">
                    <div
                        v-if="picker.isSearchable"
                        class="fi-fo-builder-block-picker-search-ctn"
                    >
                        <input
                            v-model="search"
                            :aria-label="picker.searchPrompt ?? undefined"
                            :placeholder="picker.searchPrompt ?? undefined"
                            type="text"
                            class="fi-input"
                            @keydown.enter.prevent
                        />
                    </div>

                    <div
                        :class="
                            picked.hasGroups
                                ? [
                                      picker.gridAttributes.class,
                                      'fi-fo-builder-block-picker-groups',
                                  ]
                                : undefined
                        "
                        :style="
                            picked.hasGroups
                                ? (picker.gridAttributes.style ?? undefined)
                                : undefined
                        "
                    >
                        <div
                            v-for="[group, blocks] in picked.groups"
                            :key="group"
                            :role="group ? 'group' : undefined"
                            :aria-label="group || undefined"
                            :class="
                                picked.hasGroups
                                    ? 'fi-fo-builder-block-picker-group'
                                    : (picker.gridAttributes.class ?? undefined)
                            "
                            :style="
                                picked.hasGroups
                                    ? undefined
                                    : (picker.gridAttributes.style ?? undefined)
                            "
                        >
                            <div
                                v-if="group"
                                class="fi-fo-builder-block-picker-group-label"
                            >
                                {{ group }}
                            </div>
                            <button
                                v-for="block in blocks"
                                :key="block.name"
                                type="button"
                                class="fi-dropdown-list-item fi-color fi-color-gray"
                                @click="choose(block.name)"
                            >
                                <Icon
                                    :icon="block.icon"
                                    class="fi-color fi-color-gray fi-text-color-500"
                                />
                                <TextContent
                                    class="fi-dropdown-list-item-label"
                                    :text="block.label"
                                />
                            </button>
                        </div>
                    </div>

                    <TextContent
                        v-if="
                            picker.isSearchable &&
                            search.trim() &&
                            picked.visibleBlocks.length === 0
                        "
                        tag="div"
                        role="status"
                        aria-live="polite"
                        class="fi-fo-builder-block-picker-no-search-results-message"
                        :text="picker.noSearchResultsMessage"
                    />
                </div>
            </PopoverContent>
        </Popover>
    </div>
</template>
