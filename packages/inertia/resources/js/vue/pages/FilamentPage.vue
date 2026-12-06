<script setup lang="ts">
import { usePage as useInertiaPage } from '@inertiajs/vue3'
import { computed, watchEffect } from 'vue'
import type { ActionsProp } from '../../core/page-client.ts'
import type { NotificationNode, PageNode, Text } from '../../core/types.ts'
import Modal from '../components/actions/Modal.vue'
import MissingView from '../components/MissingView.vue'
import Notifications from '../components/Notifications.vue'
import Schema from '../components/Schema.vue'
import PanelLayout from '../layout/PanelLayout.vue'
import SimpleLayout from '../layout/SimpleLayout.vue'
import type { LayoutNode } from '../layout/types.ts'
import { providePageContext } from '../page-context.ts'
import PageBody from './PageBody.vue'

defineOptions({ inheritAttrs: false })

/**
 * The page component Inertia renders for every Filament page. The page's form state lives in a store in the browser,
 * and the request flow is the shared page client's (`core/page-client.ts`); this component renders its state. A custom page
 * component (`Page` in `@filament/vue`) gives its content as the default slot, in place of the content schema.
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
        layout: LayoutNode | null
        notifications: NotificationNode[]
    }
}>()

const { snapshot } = providePageContext(props as never)

const shared = computed(() => inertiaPage.props.filament)

watchEffect(() => {
    document.title = props.page.title
})
</script>

<template>
    <SimpleLayout
        v-if="isSimple"
        :brand-name="shared?.panel.brandName as Text"
        :has-logo="page.hasLogo ?? true"
        :heading="page.heading"
        :subheading="page.subheading"
        :max-width-class="page.maxWidthClass ?? null"
    >
        <slot v-if="$slots.default" />
        <MissingView v-else-if="missingView" :view="missingView" />
        <Schema v-else :schema="page.content" />
    </SimpleLayout>
    <PanelLayout v-else-if="shared?.layout" :layout="shared.layout">
        <PageBody :page="page">
            <slot v-if="$slots.default" />
            <MissingView v-else-if="missingView" :view="missingView" />
            <Schema v-else :schema="page.content" />
        </PageBody>
    </PanelLayout>
    <div v-else class="fi-layout">
        <div class="fi-main-ctn" style="display: flex; opacity: 1">
            <main id="fi-main-content" tabindex="-1" class="fi-main">
                <PageBody :page="page">
                    <slot v-if="$slots.default" />
                    <MissingView v-else-if="missingView" :view="missingView" />
                    <Schema v-else :schema="page.content" />
                </PageBody>
            </main>
        </div>
    </div>

    <!-- The modals of the mounted actions, bottom first; each opens on top of the one before it. -->
    <Modal
        v-for="modal in snapshot.modals"
        :key="`${modal.nestingIndex}.${modal.name}`"
        :modal="modal"
    />

    <Notifications :notifications="shared?.notifications ?? []" />
</template>
