import type { ReactNode } from 'react'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldError } from '../../context.tsx'
import { classNames, isFilled, textProps } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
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
}: {
    node: ComponentNode
    children: ReactNode
    className?: string
    labelPrefix?: ReactNode
    labelSuffix?: ReactNode
    labelTag?: 'label' | 'div'
}) {
    const props = node.props
    const schemas = node.schemas ?? {}
    const error = useFieldError(node.statePath)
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

/**
 * The markup of `Field::wrapInputHtml()`: the bordered input wrapper with its prefix and suffix.
 */
export function InputWrapper({
    node,
    children,
    className,
}: {
    node: ComponentNode
    children: ReactNode
    className?: string
}) {
    const props = node.props
    const error = useFieldError(node.statePath)
    const hasPrefix = Boolean(props.prefixIcon) || isFilled(props.prefixLabel)
    const hasSuffix = Boolean(props.suffixIcon) || isFilled(props.suffixLabel)

    return (
        <div
            className={classNames(
                'fi-input-wrp',
                {
                    'fi-disabled': props.isDisabled,
                    'fi-invalid': Boolean(error),
                },
                className,
            )}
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
                </div>
            )}
        </div>
    )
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
