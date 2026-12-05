import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError } from '../../context.tsx'
import { classNames, isFilled, textProps } from '../../utilities.tsx'
import { Action } from '../actions/action.tsx'
import { Icon } from '../icon.tsx'
import { Tooltip } from '../tooltip.tsx'
import { Schema } from '../schema.tsx'

/**
 * The markup of `Field::wrapEmbeddedHtml()`: label column, content column, child schemas around them
 * (helper text is the `below_content` schema) and the validation message.
 */
export function FieldWrapper({
    node,
    children,
    className,
    labelPrefix,
    labelSuffix,
    labelTag = 'label',
    error: errorOverride,
}: {
    node: ComponentNode
    children: ReactNode
    className?: string
    labelPrefix?: ReactNode
    labelSuffix?: ReactNode
    labelTag?: 'label' | 'div'
    /** The error to show instead of the field's own, for a group showing its fields' first error. */
    error?: string | null
}) {
    const props = node.props
    const schemas = node.schemas ?? {}
    const ownError = useFieldError(node.statePath)
    const error = errorOverride !== undefined ? errorOverride : ownError
    const LabelTag = labelTag
    const hasLabel = isFilled(props.label)
    const labelAttributes =
        labelTag === 'label'
            ? { htmlFor: props.id }
            : { id: `${props.id}-label` }
    const hasLabelSchemas = [
        'above_label',
        'below_label',
        'before_label',
        'after_label',
    ].some((name) => schemas[name])
    const hasBeforeContent = Boolean(schemas.before_content)
    const hasAfterContent = Boolean(schemas.after_content)

    // `filament-forms::plain-field-wrapper` (fields fused in a group): a visually hidden label and the content only.
    if (props.isPlainWrapper) {
        return (
            <div data-field-wrapper="" className="fi-fo-field">
                {hasLabel && (
                    <LabelTag
                        {...labelAttributes}
                        className="fi-fo-field-label fi-sr-only"
                        {...textProps(props.label)}
                    />
                )}
                {children}
            </div>
        )
    }

    return (
        <div
            data-field-wrapper=""
            className={classNames(
                'fi-fo-field',
                { 'fi-fo-field-has-inline-label': props.hasInlineLabel },
                className,
            )}
        >
            {hasLabel && props.isLabelHidden && (
                <LabelTag
                    {...labelAttributes}
                    className="fi-fo-field-label fi-sr-only"
                    {...textProps(props.label)}
                />
            )}

            {((hasLabel && !props.isLabelHidden) ||
                props.hasInlineLabel ||
                hasLabelSchemas ||
                labelPrefix ||
                labelSuffix) && (
                <div
                    className={classNames('fi-fo-field-label-col', {
                        'fi-vertical-align-start': props.hasInlineLabel,
                    })}
                >
                    <Schema schema={schemas.above_label} />

                    <div className="fi-fo-field-label-ctn">
                        <Schema schema={schemas.before_label} />

                        {((hasLabel && !props.isLabelHidden) ||
                            labelPrefix ||
                            labelSuffix) && (
                            <LabelTag
                                {...labelAttributes}
                                className="fi-fo-field-label"
                            >
                                {labelPrefix}

                                {hasLabel && !props.isLabelHidden && (
                                    <span className="fi-fo-field-label-content">
                                        <span {...textProps(props.label)} />
                                        {props.isMarkedAsRequired &&
                                            !props.isDisabled && (
                                                <>
                                                    <sup
                                                        aria-hidden="true"
                                                        className="fi-fo-field-label-required-mark"
                                                    >
                                                        *
                                                    </sup>
                                                    {props.shouldRenderRequiredMarkDescription && (
                                                        <span className="fi-sr-only">
                                                            {' '}
                                                            {
                                                                props.requiredMarkLabel
                                                            }
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                    </span>
                                )}

                                {labelSuffix}
                            </LabelTag>
                        )}

                        <Schema schema={schemas.after_label} />
                    </div>

                    <Schema schema={schemas.below_label} />
                </div>
            )}

            <div className="fi-fo-field-content-col">
                {schemas.above_content && (
                    <div className="fi-fo-field-content-slot">
                        <Schema schema={schemas.above_content} />
                    </div>
                )}

                {hasBeforeContent || hasAfterContent ? (
                    <div className="fi-fo-field-content-ctn">
                        {hasBeforeContent && (
                            <div className="fi-fo-field-content-slot">
                                <Schema schema={schemas.before_content} />
                            </div>
                        )}
                        <div className="fi-fo-field-content">{children}</div>
                        <Schema schema={schemas.after_content} />
                    </div>
                ) : (
                    children
                )}

                <Schema schema={schemas.below_content} />

                {error && (
                    <>
                        <Schema schema={schemas.above_error_message} />
                        <p
                            id={`${props.id}-error`}
                            data-validation-error=""
                            className="fi-fo-field-wrp-error-message"
                        >
                            {error}
                        </p>
                        <Schema schema={schemas.below_error_message} />
                    </>
                )}
            </div>

            {isFilled(props.requiredDescription) && (
                <span id={`${props.id}-required`} className="fi-sr-only">
                    {props.requiredDescription}
                </span>
            )}
        </div>
    )
}

export type ClientActionHandlers = Partial<
    Record<'copy' | 'showPassword' | 'hidePassword', () => void>
> & {
    /** Hides an action rendered by the browser, such as "Show password" while the password is shown. */
    isHidden?: (clientAction: string | null) => boolean
}

/**
 * Prefix or suffix actions (`prefixAction()`, `suffixAction()`), in the `fi-input-wrp-actions` container. Built-in
 * actions that only act in the browser (`clientAction`: copy, show or hide the password) run here instead of on
 * the server; every other action is opened or run through the page's action endpoint like any action.
 */
function AffixActions({
    actions,
    clientActions,
}: {
    actions: Array<ComponentNode & { clientAction?: string | null }>
    clientActions?: ClientActionHandlers
}) {
    const visibleActions = actions.filter(
        (action) => !clientActions?.isHidden?.(action.clientAction ?? null),
    )

    if (visibleActions.length === 0) {
        return null
    }

    return (
        <div className="fi-input-wrp-actions">
            {visibleActions.map((action) => (
                <AffixAction
                    key={(action as { key?: string }).key ?? action.type}
                    action={action}
                    clientActions={clientActions}
                />
            ))}
        </div>
    )
}

function AffixAction({
    action,
    clientActions,
}: {
    action: ComponentNode & {
        clientAction?: string | null
        copyMessage?: string
        copyMessageDuration?: number
    }
    clientActions?: ClientActionHandlers
}) {
    const [copyMessage, setCopyMessage] = useState<string | null>(null)
    const element = useRef<HTMLSpanElement>(null)

    const clientAction = action.clientAction as
        'copy' | 'showPassword' | 'hidePassword' | null | undefined

    if (!clientAction) {
        return <Action node={action} />
    }

    const onClick = () => {
        const handler = clientActions?.[clientAction]

        if (handler) {
            handler()

            return
        }

        if (clientAction === 'copy') {
            const input = element.current
                ?.closest('.fi-input-wrp')
                ?.querySelector('input')

            window.navigator.clipboard
                ?.writeText(input?.value ?? '')
                .catch(() => {})
            setCopyMessage(action.copyMessage ?? '')
            window.setTimeout(
                () => setCopyMessage(null),
                action.copyMessageDuration ?? 2000,
            )
        }
    }

    return (
        <Tooltip
            content={copyMessage}
            open={copyMessage !== null}
            isAlwaysMounted={clientAction === 'copy'}
            render={<span ref={element} />}
        >
            <Action node={action} onClick={onClick} />
        </Tooltip>
    )
}

/**
 * The markup of `Field::wrapInputHtml()`: the bordered input wrapper with its prefix and suffix, including their
 * actions.
 */
export function InputWrapper({
    node,
    children,
    className,
    clientActions,
    isDisabled,
    style,
}: {
    node: ComponentNode
    children: ReactNode
    className?: string
    /** Inline styles of the wrapper, such as an editor's `--min-height` and `--max-height`. */
    style?: CSSProperties
    clientActions?: ClientActionHandlers
    /** Overrides the field's own disabled state, for fields whose wrapper follows their input. */
    isDisabled?: boolean
}) {
    const props = node.props
    const error = useFieldError(node.statePath)
    const prefixActions = (props.prefixActions ?? []) as ComponentNode[]
    const suffixActions = (props.suffixActions ?? []) as ComponentNode[]
    const hasPrefix =
        prefixActions.length > 0 ||
        Boolean(props.prefixIcon) ||
        isFilled(props.prefixLabel)
    const hasSuffix =
        suffixActions.length > 0 ||
        Boolean(props.suffixIcon) ||
        isFilled(props.suffixLabel)

    return (
        <div
            className={classNames(
                'fi-input-wrp',
                {
                    'fi-disabled': isDisabled ?? props.isDisabled,
                    'fi-invalid': Boolean(error),
                },
                className,
            )}
            style={style}
        >
            {hasPrefix && (
                <div
                    className={classNames(
                        'fi-input-wrp-prefix',
                        'fi-input-wrp-prefix-has-content',
                        {
                            'fi-inline': props.isPrefixInline,
                            'fi-input-wrp-prefix-has-label': isFilled(
                                props.prefixLabel,
                            ),
                        },
                    )}
                >
                    <AffixActions
                        actions={prefixActions}
                        clientActions={clientActions}
                    />
                    <Icon
                        icon={props.prefixIcon}
                        className={props.prefixIconClass}
                    />
                    {isFilled(props.prefixLabel) && (
                        <span
                            className="fi-input-wrp-label"
                            {...textProps(props.prefixLabel)}
                        />
                    )}
                </div>
            )}

            <div className="fi-input-wrp-content-ctn">{children}</div>

            {hasSuffix && (
                <div
                    className={classNames('fi-input-wrp-suffix', {
                        'fi-inline': props.isSuffixInline,
                        'fi-input-wrp-suffix-has-label': isFilled(
                            props.suffixLabel,
                        ),
                    })}
                >
                    {isFilled(props.suffixLabel) && (
                        <span
                            className="fi-input-wrp-label"
                            {...textProps(props.suffixLabel)}
                        />
                    )}
                    <Icon
                        icon={props.suffixIcon}
                        className={props.suffixIconClass}
                    />
                    <AffixActions
                        actions={suffixActions}
                        clientActions={clientActions}
                    />
                </div>
            )}
        </div>
    )
}

/**
 * Whether the field has an inline prefix or suffix, which gives its input the `fi-input-has-inline-*` classes.
 */
export function useInlineAffixes(node: ComponentNode): {
    hasInlinePrefix: boolean
    hasInlineSuffix: boolean
} {
    const props = node.props

    return {
        hasInlinePrefix:
            Boolean(props.isPrefixInline) &&
            ((props.prefixActions ?? []).length > 0 ||
                Boolean(props.prefixIcon) ||
                isFilled(props.prefixLabel)),
        hasInlineSuffix:
            Boolean(props.isSuffixInline) &&
            ((props.suffixActions ?? []).length > 0 ||
                Boolean(props.suffixIcon) ||
                isFilled(props.suffixLabel)),
    }
}

/**
 * `aria-describedby` and `aria-invalid` for a field's input, as `Field::getAccessibilityAttributes()`.
 */
export function useAccessibilityAttributes(
    node: ComponentNode,
): Record<string, string | undefined> {
    const error = useFieldError(node.statePath)
    const ids: string[] = [...(node.props.descriptionIds ?? [])]

    if (error) {
        ids.splice(
            ids.length && isFilled(node.props.requiredDescription)
                ? ids.length - 1
                : ids.length,
            0,
            `${node.props.id}-error`,
        )
    }

    return {
        'aria-describedby': ids.length ? ids.join(' ') : undefined,
        'aria-invalid': error ? 'true' : undefined,
    }
}
