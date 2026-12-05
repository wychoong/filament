import type { ComponentType } from 'react'
import { actionComponents } from './components/actions/action.tsx'
import { editorComponents } from './components/fields/editors/index.tsx'
import { fieldComponents } from './components/fields/inputs.tsx'
import { entryComponents } from './components/infolists/entries.tsx'
import { jsRendererComponents } from './components/js-renderer.tsx'
import { moreLayoutComponents } from './components/layout/more.tsx'
import { layoutComponents } from './components/layout/schemas.tsx'
import { tabsComponents } from './components/layout/tabs.tsx'
import { columnComponents } from './components/table/columns.tsx'
import { editableColumnComponents } from './components/table/editable-columns.tsx'
import { tableComponents } from './components/table/table.tsx'
import FilamentPage, { SimpleFilamentPage } from './pages/page.tsx'
import type { FilamentComponentProps } from './registry.tsx'

/**
 * The components the prebuilt bundle registers, keyed by the view names their PHP classes use. The
 * build writes these names to `dist/react/components.json`, so the server can tell, in tests, which
 * views the bundle cannot render.
 */
export const builtInComponents: Record<
    string,
    ComponentType<FilamentComponentProps>
> = {
    ...layoutComponents,
    ...moreLayoutComponents,
    ...tabsComponents,
    ...fieldComponents,
    ...editorComponents,
    ...actionComponents,
    ...tableComponents,
    ...columnComponents,
    ...editableColumnComponents,
    ...jsRendererComponents,
    ...entryComponents,
}

/**
 * Inertia page components, keyed by the `$view` of the page class.
 */
export const builtInPages: Record<string, ComponentType<any>> = {
    'filament-panels::pages.page': FilamentPage,
    'filament-panels::pages.simple': SimpleFilamentPage,
}
