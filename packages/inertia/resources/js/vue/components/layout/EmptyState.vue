<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Icon from '../Icon.vue'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'

/**
 * `EmptyState::toEmbeddedHtml()`.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const footer = computed(() => props.node.schemas?.footer)
</script>

<template>
    <div class="fi-sc-empty-state">
        <section
            :class="[
                'fi-empty-state',
                {
                    'fi-compact': p.isCompact,
                    'fi-empty-state-not-contained': !p.isContained,
                },
            ]"
        >
            <div class="fi-empty-state-content">
                <div v-if="p.icon" :class="p.iconBackgroundClass">
                    <Icon
                        :icon="p.icon"
                        :size="p.iconSize"
                        :class="p.iconClass"
                    />
                </div>

                <div class="fi-empty-state-text-ctn">
                    <TextContent
                        :tag="p.headingTag ?? 'h2'"
                        class="fi-empty-state-heading"
                        :text="p.heading"
                    />
                    <TextContent
                        v-if="isFilled(p.description)"
                        tag="p"
                        class="fi-empty-state-description"
                        :text="p.description"
                    />
                    <footer
                        v-if="footer?.components.length"
                        class="fi-empty-state-footer"
                    >
                        <Schema :schema="footer" />
                    </footer>
                </div>
            </div>
        </section>
    </div>
</template>
