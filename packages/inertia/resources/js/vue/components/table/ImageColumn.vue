<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode } from '../../../core/types.ts'
import Tooltip from '../Tooltip.vue'
import EmptyCell from './EmptyCell.vue'
import ItemLink from './ItemLink.vue'

/** An `ImageColumn` cell (and an image entry's content) with the markup of `ImageColumn::toEmbeddedHtml()`. */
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
                        <img
                            v-bind="triggerProps"
                            :src="item.src ?? undefined"
                            :alt="item.alt"
                            :class="item.attributes?.class"
                            :style="item.attributes?.style ?? undefined"
                        />
                    </template>
                </Tooltip>
            </ItemLink>
            <Tooltip v-else :content="item.tooltip">
                <template #trigger="{ props: triggerProps }">
                    <img
                        v-bind="triggerProps"
                        :src="item.src ?? undefined"
                        :alt="item.alt"
                        :class="item.attributes?.class"
                        :style="item.attributes?.style ?? undefined"
                    />
                </template>
            </Tooltip>
        </template>
        <Tooltip v-if="p.remaining" :content="p.remaining.tooltip">
            <template #trigger="{ props: triggerProps }">
                <div v-bind="triggerProps" :class="p.remaining.attributes?.class" :style="p.remaining.attributes?.style ?? undefined">
                    {{ p.remaining.text }}
                </div>
            </template>
        </Tooltip>
    </div>
</template>
