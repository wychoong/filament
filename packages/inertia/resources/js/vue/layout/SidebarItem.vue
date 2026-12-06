<script setup lang="ts">
import type { NavigationItem } from '../../core/layout.ts'
import Icon from '../components/Icon.vue'
import TextContent from '../components/TextContent.vue'
import VisitLink from '../components/VisitLink.vue'

defineProps<{ item: NavigationItem }>()
</script>

<template>
    <li
        :class="[
            'fi-sidebar-item',
            {
                'fi-active': item.isActive,
                'fi-sidebar-item-has-url': Boolean(item.url),
            },
        ]"
    >
        <component
            :is="item.url && !item.shouldOpenUrlInNewTab ? VisitLink : 'a'"
            :href="item.url ?? undefined"
            :target="item.shouldOpenUrlInNewTab ? '_blank' : undefined"
            :rel="
                item.shouldOpenUrlInNewTab ? 'noopener noreferrer' : undefined
            "
            :aria-current="item.isActive ? 'page' : undefined"
            class="fi-sidebar-item-btn"
        >
            <Icon
                v-if="item.icon"
                :icon="item.icon"
                size="lg"
                class="fi-sidebar-item-icon"
            />
            <TextContent class="fi-sidebar-item-label" :text="item.label" />
            <span
                v-if="item.badge !== null && item.badge !== ''"
                class="fi-sidebar-item-badge-ctn"
            >
                <span :class="item.badgeClass ?? 'fi-badge'">{{
                    item.badge
                }}</span>
            </span>
        </component>
    </li>
</template>
