import { AlertDialog, AlertDialogContent } from '@ui-sdk/react/alert-dialog'
import { Dialog, DialogContent } from '@ui-sdk/react/dialog'
import type { FormEvent, MouseEvent, ReactNode } from 'react'
import type { ComponentNode, SchemaNode, Text } from '../../../core/types.ts'
import { ModalLevelContext, usePage } from '../../context.tsx'
import { classNames, isFilled, textProps } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { MissingView } from '../missing.tsx'
import { Schema } from '../schema.tsx'
import { Action } from './action.tsx'

type ModalContent = { html: string } | { view: string } | null

export type ModalNode = {
    name: string
    nestingIndex: number
    isAlert: boolean
    heading: Text
    description: Text
    eyebrow: Text
    icon: string | null
    iconAttributes: { class: string | null; style: string | null }
    alignment: string | null
    widthClass: string | null
    isWidthScreen: boolean
    isSlideOver: boolean
    slideOverPosition: 'start' | 'end'
    isHeaderSticky: boolean
    isFooterSticky: boolean
    isClickThrough: boolean
    isAutofocused: boolean
    hasCloseButton: boolean
    isClosedByClickingAway: boolean
    isClosedByEscaping: boolean
    closeButtonLabel: string
    closeButtonIcon: string | null
    closeButtonClass: string
    hasFormWrapper: boolean
    content: ModalContent
    contentFooter: ModalContent
    schema: SchemaNode | null
    footerActions: ComponentNode[]
    footerActionsAlignment: string | null
    cancelParentActionsOnClose: boolean | string
}

function ModalContentBlock({ content }: { content: ModalContent }) {
    if (!content) {
        return null
    }

    if ('view' in content) {
        return <MissingView view={content.view} />
    }

    return <div dangerouslySetInnerHTML={{ __html: content.html }} />
}

/**
 * Renders one mounted action's modal with the same markup as the `filament::components.modal` Blade
 * component. The dialog behaviour (top layer, focus trap, inert page, Escape) comes from UI SDK's
 * Dialog, whose content element is the `fi-modal` element.
 */
export function Modal({ modal }: { modal: ModalNode }) {
    const { unmountAction, callMountedAction } = usePage()

    const close = () => unmountAction(modal.nestingIndex)

    const hasIcon = Boolean(modal.icon)
    const hasHeading = isFilled(modal.heading)
    const hasDescription = isFilled(modal.description)
    const hasEyebrow = isFilled(modal.eyebrow)
    const hasContent = Boolean(
        modal.schema?.components.length || modal.content || modal.contentFooter,
    )
    const hasFooter = modal.footerActions.length > 0
    const isStartAligned =
        modal.alignment === 'start' || modal.alignment === 'left'

    const windowClassName = classNames(
        'fi-modal-window',
        {
            'fi-modal-window-has-close-btn': modal.hasCloseButton,
            'fi-modal-window-has-content': hasContent,
            'fi-modal-window-has-footer': hasFooter,
            'fi-modal-window-has-icon': hasIcon,
        },
        modal.alignment ? `fi-align-${modal.alignment}` : null,
        modal.widthClass,
    )

    const windowContent: ReactNode = (
        <>
            {hasHeading && (
                <div
                    className={classNames('fi-modal-header', {
                        'fi-vertical-align-center':
                            hasIcon &&
                            !hasEyebrow &&
                            !hasDescription &&
                            isStartAligned,
                    })}
                >
                    {modal.hasCloseButton && (
                        <button
                            type="button"
                            className={modal.closeButtonClass}
                            title={modal.closeButtonLabel}
                            aria-label={modal.closeButtonLabel}
                            tabIndex={modal.isClosedByEscaping ? -1 : undefined}
                            onClick={close}
                        >
                            <Icon icon={modal.closeButtonIcon} size="lg" />
                        </button>
                    )}

                    {hasIcon && (
                        <div className="fi-modal-icon-ctn">
                            <div className={modal.iconAttributes.class ?? ''}>
                                <Icon icon={modal.icon} size="lg" />
                            </div>
                        </div>
                    )}

                    <div>
                        {hasEyebrow && (
                            <p
                                className="fi-modal-eyebrow"
                                {...textProps(modal.eyebrow)}
                            />
                        )}
                        <h2
                            className="fi-modal-heading"
                            {...textProps(modal.heading)}
                        />
                        {hasDescription && (
                            <p
                                className="fi-modal-description"
                                {...textProps(modal.description)}
                            />
                        )}
                    </div>
                </div>
            )}

            {hasContent && (
                <div className="fi-modal-content">
                    <ModalContentBlock content={modal.content} />
                    <Schema schema={modal.schema} />
                    <ModalContentBlock content={modal.contentFooter} />
                </div>
            )}

            {hasFooter && (
                <div
                    className={classNames(
                        'fi-modal-footer',
                        modal.footerActionsAlignment
                            ? `fi-align-${modal.footerActionsAlignment}`
                            : null,
                    )}
                >
                    <div className="fi-modal-footer-actions">
                        {modal.footerActions.map((action, index) => (
                            <Action key={action.key ?? index} node={action} />
                        ))}
                    </div>
                </div>
            )}
        </>
    )

    const onSubmit = (event: FormEvent) => {
        event.preventDefault()
        callMountedAction()
    }

    const onWindowContainerClick = (event: MouseEvent) => {
        if (
            modal.isClosedByClickingAway &&
            event.target === event.currentTarget
        ) {
            close()
        }
    }

    // A confirmation is an alert dialog, as `requiresConfirmation()` gives the Blade modal the `alertdialog` role.
    const Root = modal.isAlert ? AlertDialog : Dialog
    const Content = modal.isAlert ? AlertDialogContent : DialogContent

    return (
        <ModalLevelContext.Provider value={modal.nestingIndex}>
            <Root
                open
                modal={modal.isClickThrough ? 'trap-focus' : true}
                dismissible={modal.isClosedByEscaping}
                onOpenChange={(
                    open: boolean,
                    details: { reason: string; cancel: () => void },
                ) => {
                    if (open) {
                        return
                    }

                    if (details.reason === 'outside-press') {
                        // Clicks outside the window land on its container, inside the dialog's content.
                        details.cancel()

                        return
                    }

                    close()
                }}
            >
                <Content
                    initialFocus={modal.isAutofocused ? 'auto' : 'content'}
                    className={classNames('fi-modal', 'fi-modal-open', {
                        'fi-modal-slide-over': modal.isSlideOver,
                        'fi-modal-slide-over-from-start':
                            modal.isSlideOver &&
                            modal.slideOverPosition === 'start',
                        'fi-modal-slide-over-from-end':
                            modal.isSlideOver &&
                            modal.slideOverPosition === 'end',
                        'fi-modal-has-sticky-header': modal.isHeaderSticky,
                        'fi-modal-has-sticky-footer': modal.isFooterSticky,
                        'fi-width-screen': modal.isWidthScreen,
                        'fi-modal-click-through': modal.isClickThrough,
                    })}
                    data-fi-modal-id={modal.name}
                >
                    {!modal.isClickThrough && (
                        <div
                            aria-hidden="true"
                            className="fi-modal-close-overlay"
                        />
                    )}

                    <div
                        className={classNames('fi-modal-window-ctn', {
                            'fi-clickable': modal.isClosedByClickingAway,
                        })}
                        onClick={onWindowContainerClick}
                    >
                        {modal.hasFormWrapper ? (
                            <form
                                className={windowClassName}
                                noValidate
                                onSubmit={onSubmit}
                            >
                                {windowContent}
                            </form>
                        ) : (
                            <div className={windowClassName}>
                                {windowContent}
                            </div>
                        )}
                    </div>
                </Content>
            </Root>
        </ModalLevelContext.Provider>
    )
}

/**
 * The modals of the mounted actions, bottom first. Each opens on top of the one before it.
 */
export function Modals({ modals }: { modals: ModalNode[] }) {
    return (
        <>
            {modals.map((modal) => (
                <Modal
                    key={`${modal.nestingIndex}.${modal.name}`}
                    modal={modal}
                />
            ))}
        </>
    )
}
