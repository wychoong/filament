import type { Component } from 'vue'
import { actionComponents } from './components/actions/index.ts'
import { fieldComponents } from './components/fields/index.ts'
import { entryComponents } from './components/infolists/index.ts'
import { layoutComponents } from './components/layout/index.ts'
import { jsRendererComponents } from './components/renderers/index.ts'
import { tableComponents } from './components/table/index.ts'
import { widgetComponents } from './components/widgets/index.ts'
import FilamentPage from './pages/FilamentPage.vue'
import SimpleFilamentPage from './pages/SimpleFilamentPage.vue'

/**
 * The components the prebuilt Vue bundle registers, keyed by the view names their PHP classes use. The build writes
 * these names to `dist/vue/components.json`, so the server can tell, in tests, which views the bundle cannot render.
 * A view not listed here renders the "not available in the Vue front end" placeholder.
 */
export const builtInComponents: Record<string, Component> = {
    ...layoutComponents,
    ...fieldComponents,
    ...actionComponents,
    ...tableComponents,
    ...entryComponents,
    ...widgetComponents,
    ...jsRendererComponents,
}

/**
 * Inertia page components, keyed by the `$view` of the page class.
 */
export const builtInPages: Record<string, Component> = {
    'filament-panels::pages.page': FilamentPage,
    'filament-panels::pages.simple': SimpleFilamentPage,
}
