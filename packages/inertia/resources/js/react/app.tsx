import { createInertiaApp } from '@inertiajs/react'
import { createRoot } from 'react-dom/client'
import { actionComponents } from './components/actions/action.tsx'
import { layoutComponents } from './components/layout/schemas.tsx'
import { fieldComponents } from './components/fields/inputs.tsx'
import FilamentPage from './pages/page.tsx'
import { registerComponents } from './registry.tsx'

export { registerComponents, resolveComponent } from './registry.tsx'
export type { FilamentComponentProps } from './registry.tsx'
export {
    usePage,
    useFieldState,
    useFieldError,
    useCondition,
} from './context.tsx'

registerComponents({
    ...layoutComponents,
    ...fieldComponents,
    ...actionComponents,
})

const pages: Record<string, unknown> = {
    'filament/page': FilamentPage,
}

createInertiaApp({
    resolve: (name: string) => {
        const page = pages[name]

        if (!page) {
            throw new Error(`Unknown Filament page component [${name}].`)
        }

        return page as never
    },
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />)
    },
    progress: false,
})
