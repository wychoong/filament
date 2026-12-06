<script setup lang="ts">
import { computed, ref } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import ChildSchema from '../ChildSchema.vue'
import Icon from '../Icon.vue'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'

/**
 * `Section`, with the markup of its `toEmbeddedHtml()`: collapsible (remembered in `localStorage` with
 * `persistCollapsed()`), aside, compact, with its header, after-header schema, content and footer.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const isCollapsible = computed(() => p.value.isCollapsible && !p.value.isAside)
const storageKey = computed(() => `filament:section:collapsed:${p.value.id}`)

const initiallyCollapsed = (): boolean => {
    if (p.value.shouldPersistCollapsed && p.value.id) {
        const stored = window.localStorage.getItem(storageKey.value)

        if (stored !== null) {
            return stored === 'true'
        }
    }

    return Boolean(p.value.isCollapsed)
}

const isCollapsed = ref(initiallyCollapsed())

const toggle = () => {
    isCollapsed.value = !isCollapsed.value

    if (p.value.shouldPersistCollapsed && p.value.id) {
        window.localStorage.setItem(storageKey.value, String(isCollapsed.value))
    }
}

const hasHeading = computed(() => isFilled(p.value.heading))
const hasDescription = computed(() => isFilled(p.value.description))
const afterHeader = computed(() => props.node.schemas?.after_header)
const hasAfterHeader = computed(() =>
    Boolean(afterHeader.value?.components?.length),
)
const hasHeader = computed(
    () =>
        Boolean(p.value.icon) ||
        hasHeading.value ||
        hasDescription.value ||
        isCollapsible.value ||
        hasAfterHeader.value,
)
const content = computed(() => props.node.schemas?.default)
const footer = computed(() => props.node.schemas?.footer)
const hasContent = computed(() => Boolean(content.value?.components?.length))
const hasFooter = computed(() => Boolean(footer.value?.components?.length))
const contentId = computed(() =>
    p.value.id && (hasContent.value || hasFooter.value)
        ? `${p.value.id}-content`
        : undefined,
)
const headingId = computed(() =>
    p.value.id && hasHeading.value ? `${p.value.id}-heading` : undefined,
)
const descriptionId = computed(() =>
    p.value.id && hasDescription.value
        ? `${p.value.id}-description`
        : undefined,
)

const onHeaderClick = (event: MouseEvent) => {
    if (
        isCollapsible.value &&
        !(event.target as HTMLElement).closest('.fi-section-header-after-ctn')
    ) {
        toggle()
    }
}
</script>

<template>
    <div :id="p.id ?? undefined" class="fi-sc-section">
        <div v-if="isFilled(p.label)" class="fi-sc-section-label-ctn">
            <ChildSchema :node="node" name="before_label" />
            <TextContent
                tag="div"
                class="fi-sc-section-label"
                :text="p.label"
            />
            <ChildSchema :node="node" name="after_label" />
        </div>

        <div
            v-if="node.schemas?.above_content"
            class="fi-sc-section-content-slot"
        >
            <ChildSchema :node="node" name="above_content" />
        </div>

        <section
            :aria-labelledby="headingId"
            :aria-describedby="descriptionId"
            :class="[
                'fi-section',
                {
                    'fi-section-not-contained': !p.isContained,
                    'fi-section-has-content-before': p.isContentBefore,
                    'fi-section-has-header': hasHeader,
                    'fi-aside': p.isAside,
                    'fi-compact': p.isCompact,
                    'fi-collapsible': isCollapsible,
                    'fi-divided': p.isDivided,
                    'fi-secondary': p.isSecondary,
                    'fi-collapsed': isCollapsible && isCollapsed,
                },
            ]"
        >
            <header
                v-if="hasHeader"
                class="fi-section-header"
                @click="onHeaderClick"
            >
                <Icon :icon="p.icon" :size="p.iconSize" :class="p.iconClass" />

                <div
                    v-if="hasHeading || hasDescription || hasAfterHeader"
                    :class="[
                        'fi-section-header-content',
                        {
                            'fi-section-header-content-has-heading':
                                hasHeading || hasDescription,
                        },
                    ]"
                >
                    <div
                        v-if="hasHeading || hasDescription"
                        class="fi-section-header-text-ctn"
                    >
                        <TextContent
                            v-if="hasHeading"
                            :id="headingId"
                            :tag="p.headingTag ?? 'h2'"
                            class="fi-section-header-heading"
                            :text="p.heading"
                        />
                        <TextContent
                            v-if="hasDescription"
                            :id="descriptionId"
                            tag="p"
                            class="fi-section-header-description"
                            :text="p.description"
                        />
                    </div>

                    <div
                        v-if="hasAfterHeader"
                        class="fi-section-header-after-ctn"
                    >
                        <Schema :schema="afterHeader" />
                    </div>
                </div>

                <button
                    v-if="isCollapsible"
                    type="button"
                    :class="p.collapseButtonClass"
                    :aria-label="isCollapsed ? p.expandLabel : p.collapseLabel"
                    :aria-expanded="!isCollapsed"
                    :aria-controls="contentId"
                    @click.stop="toggle"
                >
                    <Icon :icon="p.collapseIcon" />
                </button>
            </header>

            <div
                v-if="hasContent || hasFooter"
                :id="contentId"
                class="fi-section-content-ctn"
            >
                <Schema :schema="content" />

                <footer v-if="hasFooter" class="fi-section-footer">
                    <Schema :schema="footer" />
                </footer>
            </div>
        </section>

        <ChildSchema :node="node" name="below_content" />
    </div>
</template>
