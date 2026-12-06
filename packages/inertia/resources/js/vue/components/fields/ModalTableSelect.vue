<script setup lang="ts">
import { computed } from 'vue'
import { modalTableSelectLabels } from '../../../core/table-select.ts'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode, Text } from '../../../core/types.ts'
import Action from '../actions/Action.vue'
import TextContent from '../TextContent.vue'
import FieldWrapper from './FieldWrapper.vue'
import { useAccessibilityAttributes } from './field.ts'

/**
 * A modal table select (`ModalTableSelect::toEmbeddedHtml()`): the selected records' labels (as badges with
 * `badge()`), or the placeholder, and the select action, which opens the modal holding the `TableSelect` through the
 * page's action requests; choosing records there and confirming sets this field's state.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const labels = computed(() => modalTableSelectLabels(p.value) as Text[])
</script>

<template>
    <FieldWrapper :node="node" label-tag="div">
        <div
            :id="p.id"
            role="group"
            :aria-labelledby="`${p.id}-label`"
            :aria-describedby="accessibilityAttributes['aria-describedby']"
            :class="[
                p.extraAttributes?.class,
                'fi-fo-modal-table-select',
                {
                    'fi-fo-modal-table-select-disabled': p.isDisabled,
                    'fi-fo-modal-table-select-multiple': p.isMultiple,
                },
            ]"
            :style="p.extraAttributes?.style ?? undefined"
        >
            <template v-if="labels.length > 0">
                <div
                    v-if="p.isMultiple && p.hasBadges"
                    class="fi-fo-modal-table-select-badges-ctn"
                >
                    <span
                        v-for="(label, index) in labels"
                        :key="index"
                        :class="p.badgeClass"
                    >
                        <span class="fi-badge-label-ctn">
                            <TextContent class="fi-badge-label" :text="label" />
                        </span>
                    </span>
                </div>
                <div v-else>
                    <span v-if="p.hasBadges" :class="p.badgeClass">
                        <span class="fi-badge-label-ctn">
                            <TextContent
                                class="fi-badge-label"
                                :text="labels[0]"
                            />
                        </span>
                    </span>
                    <template v-else>
                        <span v-for="(label, index) in labels" :key="index"
                            ><TextContent :text="label" />{{
                                index < labels.length - 1 ? ', ' : ''
                            }}</span
                        >
                    </template>
                </div>
            </template>
            <TextContent
                v-else-if="isFilled(p.placeholder)"
                tag="div"
                class="fi-fo-modal-table-select-placeholder"
                :text="p.placeholder"
            />

            <div v-if="p.selectAction">
                <Action :node="p.selectAction" />
            </div>
        </div>
    </FieldWrapper>
</template>
