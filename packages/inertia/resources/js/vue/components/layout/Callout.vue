<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Icon from '../Icon.vue'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'

/**
 * `Callout::toEmbeddedHtml()`: icon, heading, description, footer actions and controls, in the callout's colour.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const hasHeading = computed(() => isFilled(p.value.heading))
const hasDescription = computed(() => isFilled(p.value.description))
const footer = computed(() => props.node.schemas?.footer)
const controls = computed(() => props.node.schemas?.controls)
const hasFooter = computed(() => Boolean(footer.value?.components.length))
const hasControls = computed(() => Boolean(controls.value?.components.length))
</script>

<template>
    <div :class="p.class" :style="p.style ?? undefined">
        <Icon
            :icon="p.icon"
            :size="p.iconSize"
            :class="p.iconClass"
            :style="p.iconStyle ?? undefined"
            aria-hidden="true"
        />

        <div
            v-if="hasHeading || hasDescription || hasFooter"
            class="fi-callout-main"
        >
            <div v-if="hasHeading || hasDescription" class="fi-callout-text">
                <h4 v-if="hasHeading" class="fi-callout-heading">
                    <span v-if="p.statusLabel" class="fi-sr-only"
                        >{{ p.statusLabel }}
                    </span>
                    <TextContent :text="p.heading" />
                </h4>

                <p v-if="hasDescription" class="fi-callout-description">
                    <span v-if="!hasHeading && p.statusLabel" class="fi-sr-only"
                        >{{ p.statusLabel }}
                    </span>
                    <TextContent :text="p.description" />
                </p>
            </div>

            <div v-if="hasFooter" class="fi-callout-footer">
                <Schema :schema="footer" />
            </div>
        </div>

        <div v-if="hasControls" class="fi-callout-controls">
            <Schema :schema="controls" />
        </div>
    </div>
</template>
