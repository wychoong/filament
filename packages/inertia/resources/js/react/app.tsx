import { createInertiaApp } from '@inertiajs/react'
import { createRoot } from 'react-dom/client'
import { builtInComponents, builtInPages } from './built-ins.tsx'
import FilamentPage from './pages/page.tsx'
import {
    registerBuiltInComponents,
    registerBuiltInPages,
    resolvePageAsync,
} from './registry.tsx'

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

registerBuiltInComponents(builtInComponents)
registerBuiltInPages(builtInPages)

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
    // A page registered in PHP as a module is loaded first; Inertia waits for the promise.
    resolve: (name: string) => {
        const page = resolvePageAsync(name)

        if (page instanceof Promise) {
            return page.then((loaded) => loaded ?? missingPage(name)) as never
        }

        return (page ?? missingPage(name)) as never
    },
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />)
    },
    progress: false,
})
