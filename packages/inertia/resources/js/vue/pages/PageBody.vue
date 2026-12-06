<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentNode, PageNode, Text } from '../../core/types.ts'
import { isFilled } from '../../core/text.ts'
import RegisteredComponent from '../components/RegisteredComponent.vue'
import Schema from '../components/Schema.vue'
import TextContent from '../components/TextContent.vue'
import Breadcrumbs from './Breadcrumbs.vue'
import SubNavigation from './SubNavigation.vue'

/**
 * The page's header (breadcrumbs, heading, subheading, header actions) and content, with the markup of the
 * `filament-panels::pages.page` Blade view.
 */
const props = defineProps<{ page: PageNode }>()

const breadcrumbs = computed(
    () => (props.page.breadcrumbs ?? []) as Array<{ url: string | null; label: Text }>,
)
const headerActions = computed(
    () => (props.page.headerActions ?? []) as ComponentNode[],
)
const subNavigation = computed(
    () =>
        props.page.subNavigation as {
            position: string
            groups: any[]
            mobileButtonClass: string
            mobileButtonIcon: string | null
        } | null,
)
const hasHeader = computed(
    () =>
        isFilled(props.page.heading) ||
        isFilled(props.page.subheading) ||
        breadcrumbs.value.length > 0 ||
        headerActions.value.length > 0,
)
</script>

<template>
    <div
        :class="[
            'fi-page',
            {
                'fi-page-has-sub-navigation': Boolean(subNavigation),
                [`fi-page-has-sub-navigation-${subNavigation?.position}`]:
                    Boolean(subNavigation),
            },
        ]"
    >
        <div class="fi-page-header-main-ctn">
            <header
                v-if="hasHeader"
                :class="[
                    'fi-header',
                    {
                        'fi-header-has-breadcrumbs': breadcrumbs.length > 0,
                        'fi-header-has-subheading': isFilled(page.subheading),
                    },
                ]"
            >
                <div>
                    <Breadcrumbs
                        v-if="breadcrumbs.length > 0"
                        :page="page"
                        :breadcrumbs="breadcrumbs"
                    />
                    <TextContent
                        v-if="isFilled(page.heading)"
                        tag="h1"
                        class="fi-header-heading"
                        :text="page.heading"
                    />
                    <TextContent
                        v-if="isFilled(page.subheading)"
                        tag="p"
                        class="fi-header-subheading"
                        :text="page.subheading"
                    />
                </div>

                <div v-if="headerActions.length > 0" class="fi-header-actions-ctn">
                    <div
                        :class="[
                            'fi-ac',
                            page.headerActionsAlignment
                                ? `fi-align-${page.headerActionsAlignment}`
                                : null,
                        ]"
                    >
                        <RegisteredComponent
                            v-for="action in headerActions"
                            :key="action.key ?? action.name"
                            :node="action"
                        />
                    </div>
                </div>
            </header>

            <SubNavigation
                v-if="subNavigation"
                :sub-navigation="subNavigation"
                part="mobile"
            />

            <div class="fi-page-main">
                <SubNavigation
                    v-if="subNavigation && subNavigation.position !== 'end'"
                    :sub-navigation="subNavigation"
                    part="sidebar"
                />
                <div class="fi-page-content">
                    <div v-if="page.headerWidgets" class="fi-page-header-widgets">
                        <Schema :schema="page.headerWidgets" />
                    </div>
                    <slot />
                    <div v-if="page.footerWidgets" class="fi-page-footer-widgets">
                        <Schema :schema="page.footerWidgets" />
                    </div>
                </div>
                <SubNavigation
                    v-if="subNavigation && subNavigation.position === 'end'"
                    :sub-navigation="subNavigation"
                    part="sidebar"
                />
            </div>
        </div>
    </div>
</template>
