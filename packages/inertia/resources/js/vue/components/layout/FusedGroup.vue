<script setup lang="ts">
import { computed } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { usePage } from '../../context.ts'
import ChildSchema from '../ChildSchema.vue'
import FieldWrapper from '../fields/FieldWrapper.vue'

/**
 * `FusedGroup::toEmbeddedHtml()`: the field wrapper (label, helper text) around the fused fields, showing the first
 * error of its fields.
 */
const props = defineProps<{ node: ComponentNode }>()

const page = usePage()
const p = computed(() => props.node.props)

const error = computed<string | null>(() => {
    for (const statePath of (p.value.errorStatePaths ?? []) as string[]) {
        const match = Object.entries(page.errors).find(
            ([path]) => path === statePath || path.startsWith(`${statePath}.`),
        )

        if (match) {
            return Array.isArray(match[1]) ? match[1][0] : match[1]
        }
    }

    return null
})

const describedBy = computed(
    () =>
        [
            p.value.helperTextId,
            p.value.id && error.value ? `${p.value.id}-error` : null,
        ]
            .filter(Boolean)
            .join(' ') || undefined,
)
</script>

<template>
    <FieldWrapper :node="node" label-tag="div" :error="error">
        <div
            :id="p.id ?? undefined"
            role="group"
            :aria-labelledby="
                p.id && isFilled(p.label) ? `${p.id}-label` : undefined
            "
            :aria-describedby="describedBy"
            class="fi-sc-fused-group"
        >
            <ChildSchema :node="node" />
        </div>
    </FieldWrapper>
</template>
