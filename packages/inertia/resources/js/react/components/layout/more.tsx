import {
    createContext,
    useContext,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react'
import { evaluate } from '../../../core/expressions.ts'
import type { ComponentNode, Text } from '../../../core/types.ts'
import {
    useCondition,

    useModalLevel,
    usePage,
} from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { resolveComponent } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    plainText,
    textProps,
} from '../../utilities.tsx'
import { Action } from '../actions/action.tsx'
import { FieldWrapper } from '../fields/field-wrapper.tsx'
import { Icon } from '../icon.tsx'
import { Missing } from '../missing.tsx'
import { BareSchemaComponent, ChildSchema, Schema } from '../schema.tsx'
import { Tooltip } from '../tooltip.tsx'

/**
 * `Fieldset::toEmbeddedHtml()`: a `<fieldset>` with its legend (and required mark) around the child schema.
 */
export function Fieldset({ node }: FilamentComponentProps) {
    const props = node.props

    return (
        <fieldset
            id={props.id ?? undefined}
            className={classNames('fi-sc-fieldset', 'fi-fieldset', {
                'fi-fieldset-label-hidden': props.isLabelHidden,
                'fi-fieldset-not-contained': !props.isContained,
            })}
        >
            {isFilled(props.label) && (
                <legend>
                    <span {...textProps(props.label)} />
                    {props.isMarkedAsRequired && (
                        <>
                            <sup
                                aria-hidden="true"
                                className="fi-fieldset-label-required-mark"
                            >
                                *
                            </sup>
                            <span className="fi-sr-only">
                                {' '}
                                {props.requiredMarkLabel}
                            </span>
                        </>
                    )}
                </legend>
            )}
            <ChildSchema node={node} />
        </fieldset>
    )
}

function FlexChild({
    node,
    isGrowable,
}: {
    node: ComponentNode
    isGrowable: boolean
}) {
    const isVisible = useCondition(node.visibility)
    const Component = resolveComponent(node.type) ?? Missing

    if (node.kind === 'action' || node.kind === 'action-group') {
        return (
            <div>
                <Component node={node} />
            </div>
        )
    }

    return (
        <div
            className={classNames({
                'fi-growable': isGrowable,
                'fi-hidden': !isVisible,
            })}
        >
            {isVisible && <Component node={node} />}
        </div>
    )
}

/**
 * `Flex::toEmbeddedHtml()`: the children side by side from a breakpoint, each in its own `div` (no grid cells),
 * growing when `grow()`.
 */
export function Flex({ node }: FilamentComponentProps) {
    const props = node.props
    const children = node.schemas?.default?.components ?? []
    const growable: boolean[] = props.growable ?? []

    return (
        <div
            className={classNames(
                'fi-sc-flex',
                { 'fi-dense': props.isDense },
                `fi-from-${props.fromBreakpoint ?? 'default'}`,
                props.verticalAlignment
                    ? `fi-vertical-align-${props.verticalAlignment}`
                    : null,
                props.alignment ? `fi-align-${props.alignment}` : null,
            )}
        >
            {children.map((child, index) => (
                <FlexChild
                    key={child.key ?? `${child.type}-${index}`}
                    node={child}
                    isGrowable={growable[index] ?? true}
                />
            ))}
        </div>
    )
}

/**
 * `FusedGroup::toEmbeddedHtml()`: the field wrapper (label, helper text) around the fused fields, showing the first
 * error of its fields.
 */
export function FusedGroup({ node }: FilamentComponentProps) {
    const props = node.props
    const { errors } = usePage()
    const statePaths: string[] = props.errorStatePaths ?? []
    let error: string | null = null

    for (const statePath of statePaths) {
        const match = Object.entries(errors).find(
            ([path]) => path === statePath || path.startsWith(`${statePath}.`),
        )

        if (match) {
            error = Array.isArray(match[1]) ? match[1][0] : match[1]

            break
        }
    }

    const groupLabelId =
        props.id && isFilled(props.label) ? `${props.id}-label` : undefined
    const describedBy = [
        props.helperTextId,
        props.id && error ? `${props.id}-error` : null,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <FieldWrapper node={node} labelTag="div" error={error}>
            <div
                id={props.id ?? undefined}
                role="group"
                aria-labelledby={groupLabelId}
                aria-describedby={describedBy || undefined}
                className="fi-sc-fused-group"
            >
                <ChildSchema node={node} />
            </div>
        </FieldWrapper>
    )
}

/**
 * `Callout::toEmbeddedHtml()`: icon, heading, description, footer actions and controls, in the callout's colour.
 */
export function Callout({ node }: FilamentComponentProps) {
    const props = node.props
    const hasHeading = isFilled(props.heading)
    const hasDescription = isFilled(props.description)
    const footer = node.schemas?.footer
    const controls = node.schemas?.controls
    const hasFooter = Boolean(footer?.components.length)
    const hasControls = Boolean(controls?.components.length)

    return (
        <div className={props.class} style={parseStyle(props.style)}>
            <Icon
                icon={props.icon}
                size={props.iconSize}
                className={props.iconClass}
                style={props.iconStyle}
                aria-hidden="true"
            />

            {(hasHeading || hasDescription || hasFooter) && (
                <div className="fi-callout-main">
                    {(hasHeading || hasDescription) && (
                        <div className="fi-callout-text">
                            {hasHeading && (
                                <h4 className="fi-callout-heading">
                                    {props.statusLabel && (
                                        <span className="fi-sr-only">
                                            {props.statusLabel}{' '}
                                        </span>
                                    )}
                                    <span {...textProps(props.heading)} />
                                </h4>
                            )}

                            {hasDescription && (
                                <p className="fi-callout-description">
                                    {!hasHeading && props.statusLabel && (
                                        <span className="fi-sr-only">
                                            {props.statusLabel}{' '}
                                        </span>
                                    )}
                                    <span {...textProps(props.description)} />
                                </p>
                            )}
                        </div>
                    )}

                    {hasFooter && (
                        <div className="fi-callout-footer">
                            <Schema schema={footer} />
                        </div>
                    )}
                </div>
            )}

            {hasControls && (
                <div className="fi-callout-controls">
                    <Schema schema={controls} />
                </div>
            )}
        </div>
    )
}

/**
 * `EmptyState::toEmbeddedHtml()`.
 */
export function EmptyState({ node }: FilamentComponentProps) {
    const props = node.props
    const HeadingTag = (props.headingTag ?? 'h2') as 'h2'
    const footer = node.schemas?.footer

    return (
        <div className="fi-sc-empty-state">
            <section
                className={classNames('fi-empty-state', {
                    'fi-compact': props.isCompact,
                    'fi-empty-state-not-contained': !props.isContained,
                })}
            >
                <div className="fi-empty-state-content">
                    {props.icon && (
                        <div className={props.iconBackgroundClass}>
                            <Icon
                                icon={props.icon}
                                size={props.iconSize}
                                className={props.iconClass}
                            />
                        </div>
                    )}

                    <div className="fi-empty-state-text-ctn">
                        <HeadingTag
                            className="fi-empty-state-heading"
                            {...textProps(props.heading)}
                        />

                        {isFilled(props.description) && (
                            <p
                                className="fi-empty-state-description"
                                {...textProps(props.description)}
                            />
                        )}

                        {Boolean(footer?.components.length) && (
                            <footer className="fi-empty-state-footer">
                                <Schema schema={footer} />
                            </footer>
                        )}
                    </div>
                </div>
            </section>
        </div>
    )
}

/**
 * `Image::toEmbeddedHtml()`, with its tooltip.
 */
export function SchemaImage({ node }: FilamentComponentProps) {
    const props = node.props
    const image = (
        <img
            alt={props.alt ?? ''}
            src={props.url}
            className={props.class}
            style={parseStyle(props.style)}
        />
    )

    return isFilled(props.tooltip) ? (
        <Tooltip content={props.tooltip} render={image} />
    ) : (
        image
    )
}

/**
 * `UnorderedList::toEmbeddedHtml()`: each child in a list item, in the list's columns.
 */
export function UnorderedList({ node }: FilamentComponentProps) {
    const children = node.schemas?.default?.components ?? []

    return (
        <ul className={node.props.class} style={parseStyle(node.props.style)}>
            {children.map((child, index) => (
                <li key={child.key ?? `${child.type}-${index}`}>
                    <BareSchemaComponent node={child} />
                </li>
            ))}
        </ul>
    )
}

/**
 * `Html::toEmbeddedHtml()`: HTML the developer gave as `Htmlable` (or text).
 */
export function Html({ node }: FilamentComponentProps) {
    const content: Text = node.props.content

    if (content && typeof content === 'object') {
        return <div dangerouslySetInnerHTML={{ __html: content.html }} />
    }

    return <>{content ?? null}</>
}

type WizardContextValue = {
    currentStepKey: string | null
}

const WizardContext = createContext<WizardContextValue>({
    currentStepKey: null,
})

function readStepFromUrl(queryStringKey: string | null): string | null {
    if (!queryStringKey) {
        return null
    }

    return new URL(window.location.href).searchParams.get(queryStringKey)
}

/**
 * A wizard, with the markup of `Wizard::toEmbeddedHtml()`: the header of steps (completed, active, upcoming), every
 * step's panel (only the active one shown, by the theme's CSS), and the previous / next / submit footer. Going to the
 * next step calls the wizard's exposed `nextStep()` through the page's component endpoint, which validates the
 * current step (its errors appear on its fields) and answers with the `next-wizard-step` event naming the next step.
 * Going back, and to a completed step from the header, needs no request.
 */
export function Wizard({ node }: FilamentComponentProps) {
    const props = node.props
    const { store, callComponentMethod } = usePage()
    const nestingIndex = useModalLevel()
    const state = useSyncExternalStore(store.subscribe, store.getState)
    const allSteps = node.schemas?.default?.components ?? []
    const steps = useMemo(
        () => allSteps.filter((step) => evaluate(step.visibility, state)),
        [allSteps, state],
    )
    const stepKeys = steps.map((step) => step.props.stepKey as string)
    const element = useRef<HTMLDivElement>(null)
    const [isRequesting, setIsRequesting] = useState(false)

    const [currentStepKey, setCurrentStepKey] = useState<string | null>(() => {
        const fromUrl = props.isStepPersistedInQueryString
            ? readStepFromUrl(props.stepQueryStringKey)
            : null
        const fromUrlStep = steps.find(
            (step) =>
                step.props.stepKey === fromUrl || step.props.id === fromUrl,
        )

        return (
            fromUrlStep?.props.stepKey ??
            steps[Math.max((props.startStep ?? 1) - 1, 0)]?.props.stepKey ??
            stepKeys[0] ??
            null
        )
    })

    const currentIndex = Math.max(
        currentStepKey ? stepKeys.indexOf(currentStepKey) : 0,
        0,
    )
    const isFirstStep = currentIndex <= 0
    const isLastStep = currentIndex >= stepKeys.length - 1

    const goToStep = (stepKey: string) => {
        setCurrentStepKey(stepKey)

        if (props.isStepPersistedInQueryString && props.stepQueryStringKey) {
            const url = new URL(window.location.href)
            url.searchParams.set(props.stepQueryStringKey, stepKey)
            window.history.replaceState(window.history.state, '', url)
        }

        element.current?.scrollIntoView?.({ block: 'start' })
    }

    const isStepAccessible = (stepKey: string) =>
        props.isSkippable || stepKeys.indexOf(stepKey) <= currentIndex

    const requestNextStep = async () => {
        if (isLastStep || isRequesting || !node.key) {
            return
        }

        setIsRequesting(true)

        try {
            const response = await callComponentMethod(
                node.key,
                'nextStep',
                {
                    currentStepIndex: currentIndex,
                    currentStepKey: stepKeys[currentIndex],
                },
                nestingIndex,
            )

            const event = response.events?.find(
                (candidate) => candidate.name === 'next-wizard-step',
            )
            const nextStepKey = event?.parameters?.step

            if (typeof nextStepKey === 'string' && stepKeys.includes(nextStepKey)) {
                goToStep(nextStepKey)
            }
        } finally {
            setIsRequesting(false)
        }
    }

    const previousAction = props.previousAction
    const nextAction = props.nextAction

    return (
        <WizardContext.Provider value={{ currentStepKey }}>
            <div
                ref={element}
                id={props.id ?? undefined}
                className={classNames('fi-sc-wizard', {
                    'fi-contained': props.isContained,
                    'fi-sc-wizard-header-hidden': props.isHeaderHidden,
                })}
            >
                {!props.isHeaderHidden && (
                    <ol
                        aria-label={
                            isFilled(props.label)
                                ? plainText(props.label)
                                : undefined
                        }
                        role="list"
                        className="fi-sc-wizard-header"
                    >
                        {steps.map((step, index) => {
                            const isCompleted = currentIndex > index
                            const isActive = currentIndex === index

                            return (
                                <li
                                    key={step.props.stepKey}
                                    className={classNames(
                                        'fi-sc-wizard-header-step',
                                        {
                                            'fi-active': isActive,
                                            'fi-completed': isCompleted,
                                        },
                                    )}
                                >
                                    <button
                                        type="button"
                                        id={
                                            step.props.id
                                                ? `${step.props.id}-tab`
                                                : undefined
                                        }
                                        aria-controls={step.props.id ?? undefined}
                                        aria-current={
                                            isActive ? 'step' : undefined
                                        }
                                        disabled={
                                            !isStepAccessible(
                                                step.props.stepKey,
                                            ) || previousAction?.isDisabled
                                        }
                                        onClick={() =>
                                            goToStep(step.props.stepKey)
                                        }
                                        className="fi-sc-wizard-header-step-btn"
                                    >
                                        <div className="fi-sc-wizard-header-step-icon-ctn">
                                            {isCompleted ? (
                                                <Icon
                                                    icon={
                                                        step.props
                                                            .completedIcon ??
                                                        props.completedIcon
                                                    }
                                                    size="lg"
                                                />
                                            ) : step.props.icon ? (
                                                <Icon
                                                    icon={step.props.icon}
                                                    size="lg"
                                                />
                                            ) : (
                                                <span
                                                    aria-hidden="true"
                                                    className="fi-sc-wizard-header-step-number"
                                                >
                                                    {String(index + 1).padStart(
                                                        2,
                                                        '0',
                                                    )}
                                                </span>
                                            )}
                                        </div>

                                        <div className="fi-sc-wizard-header-step-text">
                                            <span
                                                className={classNames(
                                                    'fi-sc-wizard-header-step-label',
                                                    {
                                                        'fi-sr-only':
                                                            step.props
                                                                .isLabelHidden,
                                                    },
                                                )}
                                                {...textProps(step.props.label)}
                                            />

                                            {isFilled(
                                                step.props.description,
                                            ) && (
                                                <span
                                                    className="fi-sc-wizard-header-step-description"
                                                    {...textProps(
                                                        step.props.description,
                                                    )}
                                                />
                                            )}

                                            <span className="fi-sr-only">
                                                {isCompleted
                                                    ? props.completedStatusLabel
                                                    : isActive
                                                      ? ''
                                                      : props.upcomingStatusLabel}
                                            </span>
                                        </div>
                                    </button>

                                    {index < steps.length - 1 && (
                                        <svg
                                            fill="none"
                                            preserveAspectRatio="none"
                                            viewBox="0 0 22 80"
                                            aria-hidden="true"
                                            className="fi-sc-wizard-header-step-separator"
                                        >
                                            <path
                                                d="M0 -2L20 40L0 82"
                                                strokeLinejoin="round"
                                                stroke="currentcolor"
                                                vectorEffect="non-scaling-stroke"
                                            />
                                        </svg>
                                    )}
                                </li>
                            )
                        })}
                    </ol>
                )}

                {allSteps.map((step, index) => (
                    <BareSchemaComponent
                        key={step.key ?? `step-${index}`}
                        node={step}
                    />
                ))}

                <div className="fi-sc-wizard-footer">
                    {!isFirstStep && previousAction && (
                        <div>
                            <Action
                                node={previousAction}
                                onClick={() =>
                                    goToStep(stepKeys[currentIndex - 1])
                                }
                            />
                        </div>
                    )}

                    {isFirstStep && <HtmlOrText content={props.cancelAction} />}

                    {nextAction && (
                        <div
                            className={classNames({ 'fi-hidden': isLastStep })}
                            aria-disabled={isRequesting ? 'true' : undefined}
                        >
                            <Action
                                node={nextAction}
                                onClick={() => void requestNextStep()}
                            />
                        </div>
                    )}

                    <div className={classNames({ 'fi-hidden': !isLastStep })}>
                        <HtmlOrText content={props.submitAction} />
                    </div>
                </div>
            </div>
        </WizardContext.Provider>
    )
}

function HtmlOrText({ content }: { content: Text }): ReactNode {
    if (!isFilled(content)) {
        return <div />
    }

    if (content && typeof content === 'object') {
        return <div dangerouslySetInnerHTML={{ __html: content.html }} />
    }

    return <div>{content}</div>
}

/**
 * A wizard step's panel, `Step::toEmbeddedHtml()`, active when it is the wizard's current step.
 */
export function WizardStep({ node }: FilamentComponentProps) {
    const { currentStepKey } = useContext(WizardContext)
    const props = node.props

    return (
        <div
            id={props.id ?? undefined}
            role="group"
            aria-labelledby={props.id ? `${props.id}-tab` : undefined}
            className={classNames('fi-sc-wizard-step', {
                'fi-active': currentStepKey === props.stepKey,
            })}
        >
            <ChildSchema node={node} />
        </div>
    )
}

export const moreLayoutComponents = {
    'filament-schemas::components.callout': Callout,
    'filament-schemas::components.empty-state': EmptyState,
    'filament-schemas::components.fieldset': Fieldset,
    'filament-schemas::components.flex': Flex,
    'filament-schemas::components.fused-group': FusedGroup,
    'filament-schemas::components.image': SchemaImage,
    'filament-schemas::components.unordered-list': UnorderedList,
    'filament-schemas::components.wizard': Wizard,
    'filament-schemas::components.wizard.step': WizardStep,
    'Filament\\Schemas\\Components\\Html': Html,
}

