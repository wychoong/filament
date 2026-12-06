import type { Component } from 'vue'
import FilamentPage from './pages/FilamentPage.vue'
import SimpleFilamentPage from './pages/SimpleFilamentPage.vue'

/**
 * The components the prebuilt Vue bundle registers, keyed by the view names their PHP classes use. The build writes
 * these names to `dist/vue/components.json`, so the server can tell, in tests, which views the bundle cannot render.
 * A view not listed here renders the "not available in the Vue front end" placeholder.
 */
export const builtInComponents: Record<string, Component> = {}

/**
 * Inertia page components, keyed by the `$view` of the page class.
 */
export const builtInPages: Record<string, Component> = {
    'filament-panels::pages.page': FilamentPage,
    'filament-panels::pages.simple': SimpleFilamentPage,
}
