import { createInertiaApp } from '@inertiajs/vue3'
import { createApp, defineComponent, h, type Component } from 'vue'
import { builtInComponents, builtInPages } from './built-ins.ts'
import FilamentPage from './pages/FilamentPage.vue'
import { registerComponents, registerPages, resolvePage } from './registry.ts'

export { registerComponents, registerPages, resolveComponent } from './registry.ts'
export type { FilamentComponentProps } from './registry.ts'
export {
    usePage,
    useFieldState,
    useFieldError,
    useCondition,
} from './context.ts'

registerComponents(builtInComponents)
registerPages(builtInPages)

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
    resolve: (name: string) => (resolvePage(name) ?? missingPage(name)) as never,
    setup({ el, App, props, plugin }) {
        createApp({ render: () => h(App, props) })
            .use(plugin)
            .mount(el)
    },
    progress: false,
})
