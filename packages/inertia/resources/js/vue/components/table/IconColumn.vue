<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import Icon from '../Icon.vue'
import Tooltip from '../Tooltip.vue'
import EmptyCell from './EmptyCell.vue'
import ItemLink from './ItemLink.vue'

/**
 * An `IconColumn` cell with the markup of `IconColumn::toEmbeddedHtml()`: each icon, with its tooltip, followed by
 * its text alternative for assistive technology.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props as Record<string, any>)
</script>

<template>
    <EmptyCell v-if="p.isEmpty" :props="p as any" />
    <div v-else :class="p.attributes?.class" :style="p.attributes?.style ?? undefined">
        <template v-for="(item, index) in p.items" :key="index">
            <ItemLink v-if="item.url" :url="item.url" :should-open-url-in-new-tab="item.shouldOpenUrlInNewTab">
                <Tooltip :content="item.tooltip">
                    <template #trigger="{ props: triggerProps }">
                        <Icon
                            v-bind="triggerProps"
                            :icon="item.icon"
                            :size="item.size"
                            :class="item.attributes.class"
                            :style="item.attributes.style ?? undefined"
                        />
                    </template>
                </Tooltip>
                <span v-if="item.textAlternative" class="fi-sr-only">{{ item.textAlternative }}</span>
            </ItemLink>
            <template v-else>
                <Tooltip :content="item.tooltip">
                    <template #trigger="{ props: triggerProps }">
                        <Icon
                            v-bind="triggerProps"
                            :icon="item.icon"
                            :size="item.size"
                            :class="item.attributes.class"
                            :style="item.attributes.style ?? undefined"
                        />
                    </template>
                </Tooltip>
                <span v-if="item.textAlternative" class="fi-sr-only">{{ item.textAlternative }}</span>
            </template>
        </template>
    </div>
</template>
