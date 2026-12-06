<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { usePage } from '../../context.ts'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'
import VisitLink from '../VisitLink.vue'

/**
 * The markup of `Entry::wrapEmbeddedHtml()`: the label column (with the slots around the label, such as hints in
 * `after_label`), and the content column, whose content links to the entry's URL, mounts its action, or is a `div`,
 * with the slots around it (helper text is `below_content`). The default slot receives `isInteractive`.
 */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()
const p = computed(() => props.node.props)
const schemas = computed(() => props.node.schemas ?? {})
const hasLabel = computed(() => isFilled(p.value.label))
const hasLabelSchemas = computed(() =>
    ['above_label', 'below_label', 'before_label', 'after_label'].some((name) => schemas.value[name]),
)
const contentClass = computed(() => ['fi-in-entry-content', p.value.alignmentClass])
</script>

<template>
    <div
        :class="[p.wrapperAttributes?.class, 'fi-in-entry', { 'fi-in-entry-has-inline-label': p.hasInlineLabel }]"
        :style="p.wrapperAttributes?.style ?? undefined"
    >
        <TextContent
            v-if="hasLabel && p.isLabelHidden"
            tag="div"
            class="fi-in-entry-label fi-sr-only"
            role="term"
            :text="p.label"
        />

        <div v-if="(hasLabel && !p.isLabelHidden) || p.hasInlineLabel || hasLabelSchemas" class="fi-in-entry-label-col">
            <Schema :schema="schemas.above_label" />
            <div
                v-if="(hasLabel && !p.isLabelHidden) || schemas.before_label || schemas.after_label"
                class="fi-in-entry-label-ctn"
            >
                <Schema :schema="schemas.before_label" />
                <TextContent v-if="hasLabel && !p.isLabelHidden" tag="div" class="fi-in-entry-label" role="term" :text="p.label" />
                <Schema :schema="schemas.after_label" />
            </div>
            <Schema :schema="schemas.below_label" />
        </div>

        <div class="fi-in-entry-content-col">
            <div v-if="p.hasAboveContent || schemas.above_content" class="fi-in-entry-content-slot">
                <Schema :schema="schemas.above_content" />
            </div>
            <div class="fi-in-entry-content-ctn" role="definition">
                <div v-if="p.hasBeforeContent || schemas.before_content" class="fi-in-entry-content-slot">
                    <Schema :schema="schemas.before_content" />
                </div>
                <template v-if="p.url">
                    <a v-if="p.shouldOpenUrlInNewTab" :href="p.url" target="_blank" rel="noopener noreferrer" :class="contentClass">
                        <slot :is-interactive="true" />
                    </a>
                    <VisitLink v-else :href="p.url" :class="contentClass"><slot :is-interactive="true" /></VisitLink>
                </template>
                <button v-else-if="p.action" type="button" :class="contentClass" @click="page.mountAction(p.action, true)">
                    <slot :is-interactive="true" />
                </button>
                <div v-else :class="contentClass"><slot :is-interactive="false" /></div>
                <Schema :schema="schemas.after_content" />
            </div>
            <Schema :schema="schemas.below_content" />
        </div>
    </div>
</template>
