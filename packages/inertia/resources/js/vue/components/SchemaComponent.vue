<script setup lang="ts">
import { computed } from 'vue'
import type { Expression } from '../../core/expressions.ts'
import type { ComponentNode } from '../../core/types.ts'
import { useCondition } from '../context.ts'
import { resolveComponent } from '../registry.ts'
import Missing from './Missing.vue'

const props = defineProps<{ node: ComponentNode; isInline: boolean }>()

const NEVER: Expression = { type: 'constant', value: false }

const isVisible = useCondition(() => props.node.visibility)

const disabledWhen = computed(
    () => props.node.props?.disabledWhen as Expression | null | undefined,
)

const isDisabledByCondition = useCondition(() => disabledWhen.value ?? NEVER)

// A `When` disabled condition is evaluated in the browser, so the field is disabled without a request.
const node = computed<ComponentNode>(() =>
    disabledWhen.value
        ? {
              ...props.node,
              props: {
                  ...props.node.props,
                  isDisabled:
                      Boolean(props.node.props?.isContainerDisabled) ||
                      isDisabledByCondition.value,
              },
          }
        : props.node,
)

const component = computed(() => resolveComponent(node.value.type) ?? Missing)

const isAction = computed(
    () => node.value.kind === 'action' || node.value.kind === 'action-group',
)

const wrapperTag = computed(() =>
    node.value.visibility && isVisible.value ? 'fieldset' : 'div',
)
</script>

<template>
    <div
        v-if="isAction"
        :class="['fi-sc-action', { 'fi-hidden': !isVisible }]"
    >
        <component :is="component" v-if="isVisible" :node="node" />
    </div>
    <template v-else-if="node.isLiberatedFromContainerGrid">
        <div v-if="isVisible" class="fi-sc-liberated">
            <component :is="component" :node="node" />
        </div>
    </template>
    <component
        :is="wrapperTag"
        v-else
        :role="wrapperTag === 'fieldset' ? 'none' : undefined"
        :class="[
            isInline ? null : node.gridColumn?.class,
            { 'fi-hidden': !isVisible },
            node.maxWidth,
            { 'fi-sc-visibility-fieldset': wrapperTag === 'fieldset' },
        ]"
        :style="isInline ? undefined : (node.gridColumn?.style ?? undefined)"
    >
        <div
            v-if="isVisible"
            :class="['fi-sc-component', { 'fi-grid-ctn': node.isGridContainer }]"
        >
            <component :is="component" :node="node" />
        </div>
    </component>
</template>
