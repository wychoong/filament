<script setup lang="ts">
import { computed } from 'vue'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import ItemLink from './ItemLink.vue'
import type { TextItem } from './types.ts'

/**
 * The content of a text item, with its icon before or after it, as the embedded HTML of `TextColumn`. (HTML the
 * server marked as safe, as the item's only content, is set on the item's element by `TextItemElement` instead.)
 */
const props = defineProps<{ item: TextItem }>()

const isHtml = computed(() => Boolean(props.item.text && typeof props.item.text === 'object'))
</script>

<template>
    <template v-if="item.iconPosition === 'before' && item.icon">
        <Icon
            :icon="item.icon"
            :size="item.iconSize"
            :class="item.iconAttributes?.class"
            :style="item.iconAttributes?.style ?? undefined"
            aria-hidden="true"
        />{{ ' ' }}
    </template>
    <template v-if="item.parts">
        <template v-for="(part, index) in item.parts" :key="index">
            <template v-if="index > 0">, </template>
            <ItemLink
                v-if="part.url"
                :url="part.url"
                :should-open-url-in-new-tab="part.shouldOpenUrlInNewTab"
                :text="part.text"
            />
            <TextContent v-else-if="part.text && typeof part.text === 'object'" :text="part.text" />
            <template v-else>{{ part.text }}</template>
        </template>
    </template>
    <ItemLink
        v-else-if="item.url"
        :url="item.url"
        :should-open-url-in-new-tab="item.shouldOpenUrlInNewTab"
        :text="item.text"
    />
    <TextContent v-else-if="isHtml" :text="item.text" />
    <template v-else>{{ item.text }}</template>
    <template v-if="item.iconPosition === 'after' && item.icon">
        {{ ' ' }}<Icon
            :icon="item.icon"
            :size="item.iconSize"
            :class="item.iconAttributes?.class"
            :style="item.iconAttributes?.style ?? undefined"
            aria-hidden="true"
        />
    </template>
</template>
