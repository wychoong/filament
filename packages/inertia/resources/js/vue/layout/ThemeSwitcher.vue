<script setup lang="ts">
import { ref } from 'vue'
import { getStoredTheme, storeTheme, type Theme } from '../../core/layout.ts'
import Icon from '../components/Icon.vue'
import type { ThemeSwitcherNode } from './types.ts'

const props = defineProps<{ switcher: ThemeSwitcherNode }>()

const emit = defineEmits<{ change: [] }>()

const theme = ref<Theme>(getStoredTheme(props.switcher.defaultTheme))

const choose = (nextTheme: Theme) => {
    storeTheme(nextTheme)
    theme.value = nextTheme
    emit('change')
}
</script>

<template>
    <div role="group" :aria-label="switcher.label" class="fi-theme-switcher">
        <button
            v-for="option in switcher.themes"
            :key="option.theme"
            type="button"
            role="menuitemradio"
            :aria-label="option.label"
            :title="option.label"
            :aria-checked="theme === option.theme"
            :class="[
                'fi-theme-switcher-btn',
                { 'fi-active': theme === option.theme },
            ]"
            @click="choose(option.theme)"
        >
            <Icon :icon="option.icon" />
        </button>
    </div>
</template>
