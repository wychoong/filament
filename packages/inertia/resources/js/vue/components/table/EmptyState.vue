<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import Action from '../actions/Action.vue'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import type { TableNode } from './types.ts'

defineProps<{ emptyState: TableNode['emptyState'] }>()
</script>

<template>
    <div class="fi-ta-empty-state" role="status">
        <div class="fi-ta-empty-state-content">
            <div class="fi-ta-empty-state-icon-bg">
                <Icon :icon="emptyState.icon" size="lg" />
            </div>

            <TextContent tag="h2" class="fi-ta-empty-state-heading" :text="emptyState.heading" />

            <TextContent
                v-if="isFilled(emptyState.description)"
                tag="p"
                class="fi-ta-empty-state-description"
                :text="emptyState.description"
            />

            <div v-if="emptyState.actions.length > 0" class="fi-ta-actions fi-align-center fi-wrapped">
                <Action v-for="action in emptyState.actions" :key="action.key ?? action.type" :node="action" />
            </div>
        </div>
    </div>
</template>
