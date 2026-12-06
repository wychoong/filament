<script setup lang="ts">
import { usePage as useInertiaPage } from '@inertiajs/vue3'
import { computed, watchEffect } from 'vue'
import type { ActionsProp } from '../../core/page-client.ts'
import type { NotificationNode, PageNode, Text } from '../../core/types.ts'
import MissingView from '../components/MissingView.vue'
import Schema from '../components/Schema.vue'
import { providePageContext } from '../page-context.ts'
import PageBody from './PageBody.vue'

defineOptions({ inheritAttrs: false })

/**
 * The page component Inertia renders for every Filament page. The page's form state lives in a store in the browser,
 * and the request flow is the shared page client's (`core/page-client.ts`); this component renders its state.
 */
const props = withDefaults(
    defineProps<{
        page: PageNode
        actions?: ActionsProp<any> | null
        table?: Record<string, any> | null
        widgets?: Record<string, any> | null
        missingView?: string
        isSimple?: boolean
    }>(),
    { actions: null, table: null, widgets: null, missingView: undefined, isSimple: false },
)

const inertiaPage = useInertiaPage<{
    filament?: {
        panel: { brandName: Text }
        layout: Record<string, any> | null
        notifications: NotificationNode[]
    }
}>()

providePageContext(props as never)

const shared = computed(() => inertiaPage.props.filament)

watchEffect(() => {
    document.title = props.page.title
})
</script>

<template>
    <div class="fi-layout">
        <div class="fi-main-ctn" style="display: flex; opacity: 1">
            <main id="fi-main-content" tabindex="-1" class="fi-main">
                <PageBody :page="page">
                    <MissingView v-if="missingView" :view="missingView" />
                    <Schema v-else :schema="page.content" />
                </PageBody>
            </main>
        </div>
    </div>
</template>
