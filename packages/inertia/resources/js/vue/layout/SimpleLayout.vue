<script setup lang="ts">
import { isFilled } from '../../core/text.ts'
import type { Text } from '../../core/types.ts'
import TextContent from '../components/TextContent.vue'

/**
 * The layout of a simple page, such as the login page, with the markup of the
 * `filament-panels::components.layout.simple` Blade layout.
 */
defineProps<{
    brandName: Text
    hasLogo: boolean
    heading: Text
    subheading: Text
    maxWidthClass: string | null
}>()
</script>

<template>
    <div class="fi-simple-layout">
        <div class="fi-simple-main-ctn">
            <main
                id="fi-main-content"
                :class="['fi-simple-main', maxWidthClass]"
            >
                <div class="fi-simple-page">
                    <div class="fi-simple-page-content">
                        <header class="fi-simple-header">
                            <TextContent
                                v-if="hasLogo"
                                tag="div"
                                class="fi-logo"
                                :text="brandName"
                            />
                            <TextContent
                                v-if="isFilled(heading)"
                                tag="h1"
                                class="fi-simple-header-heading"
                                :text="heading"
                            />
                            <TextContent
                                v-if="isFilled(subheading)"
                                tag="p"
                                class="fi-simple-header-subheading"
                                :text="subheading"
                            />
                        </header>
                        <slot />
                    </div>
                </div>
            </main>
        </div>
    </div>
</template>
