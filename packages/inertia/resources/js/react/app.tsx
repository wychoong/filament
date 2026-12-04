import { createInertiaApp } from '@inertiajs/react'
import { createRoot } from 'react-dom/client'
import { builtInComponents, builtInPages } from './built-ins.tsx'
import FilamentPage from './pages/page.tsx'
import { registerComponents, registerPages, resolvePage } from './registry.tsx'

export {
    registerComponents,
    registerPages,
    resolveComponent,
} from './registry.tsx'
export type { FilamentComponentProps } from './registry.tsx'
export {
    usePage,
    useFieldState,
    useFieldError,
    useCondition,
} from './context.tsx'

registerComponents(builtInComponents)
registerPages(builtInPages)

/**
 * A page whose `$view` has no registered page component is rendered as a standard Filament page, with
 * the "not available" placeholder in place of its content.
 */
function missingPage(view: string) {
    return function MissingPage(props: Record<string, any>) {
        return <FilamentPage {...(props as any)} missingView={view} />
    }
}

createInertiaApp({
    resolve: (name: string) =>
        (resolvePage(name) ?? missingPage(name)) as never,
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />)
    },
    progress: false,
})
