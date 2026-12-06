<script setup lang="ts">
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/vue/popover'
import { ref, watch } from 'vue'
import { requestPageData } from '../../../core/http.ts'
import {
    type ColumnManagerNode,
    type ColumnStateItem,
    visibleColumnStateItems,
} from '../../../core/table-structure.ts'
import { plainText } from '../../../core/text.ts'
import Action from '../actions/Action.vue'
import Icon from '../Icon.vue'
import ColumnManagerLabel from './ColumnManagerLabel.vue'

/**
 * The column manager's dropdown (`generateColumnManagerHtml()`): a checkbox per column, and per group (checking or
 * unchecking its columns). Without an apply action each change is applied at once; with one, when it is pressed.
 * Applying posts the state to the page's `column-manager` endpoint, which keeps it in the session, and emits
 * `applied`, after which the table reloads.
 */
const props = defineProps<{
    manager: ColumnManagerNode
    host: Record<string, string>
}>()

const emit = defineEmits<{ applied: [] }>()

const isOpen = ref(false)
const state = ref<ColumnStateItem[]>(props.manager.state)

watch(
    () => props.manager.state,
    (managerState) => {
        state.value = managerState
    },
)

const send = async (body: Record<string, unknown>) => {
    await requestPageData('column-manager', {
        method: 'POST',
        body: { ...body, _table: props.host },
    })
    emit('applied')
}

const apply = (nextState: ColumnStateItem[]) => send({ _columns: nextState })

const change = (nextState: ColumnStateItem[]) => {
    state.value = nextState

    if (props.manager.applyAction === null) {
        apply(nextState)
    }
}

const reset = () => {
    isOpen.value = false
    send({ _reset: true })
}

const applyFromFooter = () => {
    isOpen.value = false
    apply(state.value)
}
</script>

<template>
    <div class="fi-dropdown fi-ta-col-manager-dropdown">
        <Popover v-model:open="isOpen">
            <div class="fi-dropdown-trigger">
                <PopoverTrigger
                    type="button"
                    :title="plainText(manager.triggerAction.label)"
                    :aria-label="plainText(manager.triggerAction.label)"
                    :class="
                        manager.triggerAction.attributes?.class ?? undefined
                    "
                >
                    <Icon :icon="manager.triggerAction.icon" />
                </PopoverTrigger>
            </div>

            <PopoverContent
                side="bottom"
                align="end"
                :side-offset="8"
                :class="['fi-dropdown-panel', manager.widthClass]"
                :style="
                    manager.maxHeight
                        ? { maxHeight: manager.maxHeight, overflowY: 'auto' }
                        : undefined
                "
            >
                <div class="fi-ta-col-manager">
                    <div class="fi-ta-col-manager-header">
                        <component
                            :is="manager.headingTag"
                            class="fi-ta-col-manager-heading"
                        >
                            {{ manager.heading }}
                        </component>
                        <div v-if="!manager.isResetInFooter">
                            <button
                                type="button"
                                :class="manager.resetClass"
                                @click="reset"
                            >
                                <span class="fi-link-label">{{
                                    manager.resetLabel
                                }}</span>
                            </button>
                        </div>
                    </div>

                    <div
                        :class="manager.grid.class ?? undefined"
                        :style="manager.grid.style ?? undefined"
                    >
                        <div
                            v-for="item in visibleColumnStateItems(state)"
                            :key="`${item.type}::${item.name}`"
                        >
                            <div
                                v-if="item.type === 'group'"
                                class="fi-ta-col-manager-group"
                            >
                                <div class="fi-ta-col-manager-item">
                                    <ColumnManagerLabel
                                        :state="state"
                                        :item="item"
                                        :group="null"
                                        :has-checkbox="
                                            manager.hasToggleableColumns
                                        "
                                        @change="change"
                                    />
                                </div>
                                <div class="fi-ta-col-manager-group-items">
                                    <div
                                        v-for="column in visibleColumnStateItems(
                                            item.columns,
                                        )"
                                        :key="column.name"
                                    >
                                        <div class="fi-ta-col-manager-item">
                                            <ColumnManagerLabel
                                                :state="state"
                                                :item="column"
                                                :group="item.name"
                                                :has-checkbox="
                                                    manager.hasToggleableColumns
                                                "
                                                @change="change"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div v-else class="fi-ta-col-manager-item">
                                <ColumnManagerLabel
                                    :state="state"
                                    :item="item"
                                    :group="null"
                                    :has-checkbox="manager.hasToggleableColumns"
                                    @change="change"
                                />
                            </div>
                        </div>
                    </div>

                    <div
                        v-if="manager.applyAction || manager.isResetInFooter"
                        class="fi-ta-col-manager-actions-ctn"
                    >
                        <Action
                            v-if="manager.applyAction"
                            :node="manager.applyAction"
                            :click-handler="applyFromFooter"
                        />
                        <button
                            v-if="manager.isResetInFooter"
                            type="button"
                            :class="manager.resetButtonClass"
                            @click="reset"
                        >
                            <span>{{ manager.resetLabel }}</span>
                        </button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    </div>
</template>
