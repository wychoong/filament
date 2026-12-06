<script setup lang="ts">
import { computed, ref } from 'vue'
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import Action from '../actions/Action.vue'
import TextContent from '../TextContent.vue'
import EmptyCell from './EmptyCell.vue'
import TextItemElement from './TextItemElement.vue'

/**
 * A `TextColumn` cell (and a text entry's content, with `classPrefix: 'fi-in'`) with the markup of
 * `TextColumn::toEmbeddedHtml()`.
 */
const props = defineProps<{ node: ComponentNode; isInteractive?: boolean }>()

const p = computed(() => props.node.props as Record<string, any>)
const isLimited = ref(true)
const prefix = computed(() => p.value.classPrefix ?? 'fi-ta')
const prefixActions = computed<ComponentNode[]>(() => p.value.prefixActions ?? [])
const suffixActions = computed<ComponentNode[]>(() => p.value.suffixActions ?? [])
const isAffixed = computed(() => prefixActions.value.length > 0 || suffixActions.value.length > 0)

const toggleLimit = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
    isLimited.value = !isLimited.value
}
</script>

<template>
    <EmptyCell v-if="p.isEmpty" :props="p as any" />
    <TextItemElement
        v-else-if="p.layout === 'single'"
        tag="div"
        :item="p.items[0]"
        :is-interactive="Boolean(isInteractive)"
        :attributes="p.attributes"
    />
    <ul v-else-if="p.layout === 'list'" :class="p.attributes?.class" :style="p.attributes?.style ?? undefined">
        <TextItemElement
            v-for="(item, index) in p.items"
            :key="index"
            tag="li"
            :item="item"
            :is-interactive="Boolean(isInteractive)"
        />
    </ul>
    <div v-else :class="p.attributes?.class" :style="p.attributes?.style ?? undefined">
        <div v-if="prefixActions.length > 0" :class="`${prefix}-text-affix`">
            <Action v-for="(action, index) in prefixActions" :key="action.key ?? index" :node="action" />
        </div>
        <div v-if="isAffixed" :class="`${prefix}-text-affixed-content`">
            <TextContent
                v-if="isFilled(p.descriptionAbove)"
                tag="p"
                class="fi-ta-text-description"
                :text="p.descriptionAbove"
            />
            <TextItemElement
                v-if="p.isParagraph"
                tag="p"
                :item="p.items[0]"
                :is-interactive="Boolean(isInteractive)"
            />
            <ul v-else>
                <TextItemElement
                    v-for="(item, index) in p.items"
                    :key="index"
                    tag="li"
                    :item="item"
                    :is-interactive="Boolean(isInteractive)"
                    :is-hidden="Boolean(item.isOverListLimit) && isLimited"
                />
            </ul>
            <div v-if="p.listLimit" :class="`${prefix}-text-list-limited-message`">
                <div
                    v-if="p.listLimit.isExpandable"
                    role="button"
                    :aria-expanded="!isLimited"
                    class="fi-link fi-size-xs"
                    @click="toggleLimit"
                >
                    {{ isLimited ? p.listLimit.expandLabel : p.listLimit.collapseLabel }}
                </div>
                <template v-else>{{ p.listLimit.message }}</template>
            </div>
            <TextContent
                v-if="isFilled(p.descriptionBelow)"
                tag="p"
                class="fi-ta-text-description"
                :text="p.descriptionBelow"
            />
        </div>
        <template v-else>
            <TextContent
                v-if="isFilled(p.descriptionAbove)"
                tag="p"
                class="fi-ta-text-description"
                :text="p.descriptionAbove"
            />
            <TextItemElement
                v-if="p.isParagraph"
                tag="p"
                :item="p.items[0]"
                :is-interactive="Boolean(isInteractive)"
            />
            <ul v-else>
                <TextItemElement
                    v-for="(item, index) in p.items"
                    :key="index"
                    tag="li"
                    :item="item"
                    :is-interactive="Boolean(isInteractive)"
                    :is-hidden="Boolean(item.isOverListLimit) && isLimited"
                />
            </ul>
            <div v-if="p.listLimit" :class="`${prefix}-text-list-limited-message`">
                <div
                    v-if="p.listLimit.isExpandable"
                    role="button"
                    :aria-expanded="!isLimited"
                    class="fi-link fi-size-xs"
                    @click="toggleLimit"
                >
                    {{ isLimited ? p.listLimit.expandLabel : p.listLimit.collapseLabel }}
                </div>
                <template v-else>{{ p.listLimit.message }}</template>
            </div>
            <TextContent
                v-if="isFilled(p.descriptionBelow)"
                tag="p"
                class="fi-ta-text-description"
                :text="p.descriptionBelow"
            />
        </template>
        <div v-if="suffixActions.length > 0" :class="`${prefix}-text-affix`">
            <Action v-for="(action, index) in suffixActions" :key="action.key ?? index" :node="action" />
        </div>
    </div>
</template>
