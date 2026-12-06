<script setup lang="ts">
import type { PageNode, Text } from '../../core/types.ts'
import Icon from '../components/Icon.vue'
import TextContent from '../components/TextContent.vue'
import VisitLink from '../components/VisitLink.vue'

/**
 * The page's breadcrumbs, with the same markup as the `filament::breadcrumbs` Blade component.
 */
defineProps<{
    page: PageNode
    breadcrumbs: Array<{ url: string | null; label: Text }>
}>()
</script>

<template>
    <nav class="fi-breadcrumbs" :aria-label="page.breadcrumbsLabel">
        <ol class="fi-breadcrumbs-list">
            <li
                v-for="(breadcrumb, index) in breadcrumbs"
                :key="index"
                class="fi-breadcrumbs-item"
            >
                <template v-if="index > 0">
                    <Icon
                        :icon="page.breadcrumbsSeparatorIcon"
                        class="fi-breadcrumbs-item-separator fi-ltr"
                    />
                    <Icon
                        :icon="page.breadcrumbsSeparatorRtlIcon"
                        class="fi-breadcrumbs-item-separator fi-rtl"
                    />
                </template>

                <VisitLink
                    v-if="breadcrumb.url"
                    :href="breadcrumb.url"
                    :text="breadcrumb.label"
                    :aria-current="index === breadcrumbs.length - 1 ? 'page' : undefined"
                    class="fi-breadcrumbs-item-label"
                />
                <TextContent
                    v-else
                    :text="breadcrumb.label"
                    :aria-current="index === breadcrumbs.length - 1 ? 'page' : undefined"
                    class="fi-breadcrumbs-item-label"
                />
            </li>
        </ol>
    </nav>
</template>
