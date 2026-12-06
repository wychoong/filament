import { createInertiaApp } from '@inertiajs/vue3'
import { createApp, defineComponent, h, type Component } from 'vue'
import { builtInComponents, builtInPages } from './built-ins.ts'
import FilamentPage from './pages/FilamentPage.vue'
import {
    registerBuiltInComponents,
    registerBuiltInPages,
    resolvePageAsync,
} from './registry.ts'

export {
    registerComponents,
    registerPages,
    resolveComponent,
} from './registry.ts'
export type { FilamentComponentProps } from './registry.ts'
export {
    usePage,
    useFieldState,
    useFieldError,
    useCondition,
} from './context.ts'

registerBuiltInComponents(builtInComponents)
registerBuiltInPages(builtInPages)

/**
 * A page whose `$view` has no registered page component is rendered as a standard Filament page, with the
 * "not available" placeholder in place of its content.
 */
function missingPage(view: string): Component {
    return defineComponent({
        name: 'MissingPage',
        inheritAttrs: false,
        setup(_, { attrs }) {
            return () => h(FilamentPage, { ...attrs, missingView: view })
        },
    })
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
    setup({ el, App, props, plugin }) {
        createApp({ render: () => h(App, props) })
            .use(plugin)
            .mount(el)
    },
    progress: false,
})
