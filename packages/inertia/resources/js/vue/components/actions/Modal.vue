<script setup lang="ts">
import { AlertDialog, AlertDialogContent } from '@ui-sdk/vue/alert-dialog'
import { Dialog, DialogContent } from '@ui-sdk/vue/dialog'
import { computed, provide } from 'vue'
import { isFilled } from '../../../core/text.ts'
import { MODAL_LEVEL, usePage } from '../../context.ts'
import Icon from '../Icon.vue'
import MissingView from '../MissingView.vue'
import Schema from '../Schema.vue'
import TextContent from '../TextContent.vue'
import Action from './Action.vue'

/**
 * One mounted action's modal, with the markup of the `filament::components.modal` Blade component. The dialog
 * behaviour (top layer, focus trap, inert page, Escape) comes from UI SDK's `Dialog` (`AlertDialog` for a
 * confirmation), whose content element is the `fi-modal` element.
 */
const props = defineProps<{ modal: Record<string, any> }>()

const page = usePage()

provide(MODAL_LEVEL, props.modal.nestingIndex)

const close = () => page.unmountAction(props.modal.nestingIndex)

const hasIcon = computed(() => Boolean(props.modal.icon))
const hasHeading = computed(() => isFilled(props.modal.heading))
const hasDescription = computed(() => isFilled(props.modal.description))
const hasEyebrow = computed(() => isFilled(props.modal.eyebrow))
const hasContent = computed(() =>
    Boolean(props.modal.schema?.components.length || props.modal.content || props.modal.contentFooter),
)
const hasFooter = computed(() => props.modal.footerActions.length > 0)
const isStartAligned = computed(() => props.modal.alignment === 'start' || props.modal.alignment === 'left')

const windowClass = computed(() => [
    'fi-modal-window',
    {
        'fi-modal-window-has-close-btn': props.modal.hasCloseButton,
        'fi-modal-window-has-content': hasContent.value,
        'fi-modal-window-has-footer': hasFooter.value,
        'fi-modal-window-has-icon': hasIcon.value,
    },
    props.modal.alignment ? `fi-align-${props.modal.alignment}` : null,
    props.modal.widthClass,
])

const root = computed(() => (props.modal.isAlert ? AlertDialog : Dialog))
const content = computed(() => (props.modal.isAlert ? AlertDialogContent : DialogContent))
const rootProps = computed(() => ({
    open: true,
    dismissible: props.modal.isClosedByEscaping,
    // An alert dialog is always modal.
    ...(props.modal.isAlert ? {} : { modal: props.modal.isClickThrough ? 'trap-focus' : true }),
}))

const onOpenChange = (open: boolean, details: { reason: string; cancel: () => void }) => {
    if (open) {
        return
    }

    if (details.reason === 'outside-press') {
        // Clicks outside the window land on its container, inside the dialog's content.
        details.cancel()

        return
    }

    close()
}

const onWindowContainerClick = (event: MouseEvent) => {
    if (props.modal.isClosedByClickingAway && event.target === event.currentTarget) {
        close()
    }
}
</script>

<template>
    <component :is="root" v-bind="rootProps" @open-change="onOpenChange">
        <component
            :is="content"
            :initial-focus="modal.isAutofocused ? 'auto' : 'content'"
            :class="[
                'fi-modal',
                'fi-modal-open',
                {
                    'fi-modal-slide-over': modal.isSlideOver,
                    'fi-modal-slide-over-from-start': modal.isSlideOver && modal.slideOverPosition === 'start',
                    'fi-modal-slide-over-from-end': modal.isSlideOver && modal.slideOverPosition === 'end',
                    'fi-modal-has-sticky-header': modal.isHeaderSticky,
                    'fi-modal-has-sticky-footer': modal.isFooterSticky,
                    'fi-width-screen': modal.isWidthScreen,
                    'fi-modal-click-through': modal.isClickThrough,
                },
            ]"
            :data-fi-modal-id="modal.name"
        >
            <div v-if="!modal.isClickThrough" aria-hidden="true" class="fi-modal-close-overlay" />
            <div
                :class="['fi-modal-window-ctn', { 'fi-clickable': modal.isClosedByClickingAway }]"
                @click="onWindowContainerClick"
            >
                <component
                    :is="modal.hasFormWrapper ? 'form' : 'div'"
                    :class="windowClass"
                    :novalidate="modal.hasFormWrapper ? true : undefined"
                    @submit.prevent="page.callMountedAction()"
                >
                    <div
                        v-if="hasHeading"
                        :class="[
                            'fi-modal-header',
                            { 'fi-vertical-align-center': hasIcon && !hasEyebrow && !hasDescription && isStartAligned },
                        ]"
                    >
                        <button
                            v-if="modal.hasCloseButton"
                            type="button"
                            :class="modal.closeButtonClass"
                            :title="modal.closeButtonLabel"
                            :aria-label="modal.closeButtonLabel"
                            :tabindex="modal.isClosedByEscaping ? -1 : undefined"
                            @click="close"
                        >
                            <Icon :icon="modal.closeButtonIcon" size="lg" />
                        </button>

                        <div v-if="hasIcon" class="fi-modal-icon-ctn">
                            <div :class="modal.iconAttributes.class ?? ''">
                                <Icon :icon="modal.icon" size="lg" />
                            </div>
                        </div>

                        <div>
                            <TextContent v-if="hasEyebrow" tag="p" class="fi-modal-eyebrow" :text="modal.eyebrow" />
                            <TextContent tag="h2" class="fi-modal-heading" :text="modal.heading" />
                            <TextContent
                                v-if="hasDescription"
                                tag="p"
                                class="fi-modal-description"
                                :text="modal.description"
                            />
                        </div>
                    </div>

                    <div v-if="hasContent" class="fi-modal-content">
                        <template v-if="modal.content">
                            <MissingView v-if="'view' in modal.content" :view="modal.content.view" />
                            <div v-else v-html="modal.content.html" />
                        </template>
                        <Schema :schema="modal.schema" />
                        <template v-if="modal.contentFooter">
                            <MissingView v-if="'view' in modal.contentFooter" :view="modal.contentFooter.view" />
                            <div v-else v-html="modal.contentFooter.html" />
                        </template>
                    </div>

                    <div
                        v-if="hasFooter"
                        :class="['fi-modal-footer', modal.footerActionsAlignment ? `fi-align-${modal.footerActionsAlignment}` : null]"
                    >
                        <div class="fi-modal-footer-actions">
                            <Action v-for="(action, index) in modal.footerActions" :key="action.key ?? index" :node="action" />
                        </div>
                    </div>
                </component>
            </div>
        </component>
    </component>
</template>
