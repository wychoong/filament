import { useMemo } from 'react'
import type { Expression } from '../../core/expressions.ts'
import type { ComponentNode, SchemaNode } from '../../core/types.ts'
import { useCondition } from '../context.tsx'
import { resolveComponent } from '../registry.tsx'
import { classNames, parseStyle } from '../utilities.tsx'
import { Missing } from './missing.tsx'

/**
 * Renders a serialised schema with the same `fi-sc` grid markup as `Schema::toEmbeddedHtml()`.
 */
export function Schema({
    schema,
    className,
}: {
    schema: SchemaNode | null | undefined
    className?: string
}) {
    if (!schema || schema.components.length === 0) {
        return null
    }

    return (
        <div
            className={classNames(
                schema.attributes?.class,
                'fi-sc',
                {
                    'fi-inline': schema.isInline,
                    'fi-sc-has-gap': schema.hasGap,
                    'fi-sc-dense': schema.isDense,
                },
                schema.alignment ? `fi-align-${schema.alignment}` : null,
                className,
            )}
            style={parseStyle(schema.attributes?.style)}
        >
            {schema.components.map((node, index) => (
                <SchemaComponent
                    key={node.key ?? `${node.type}-${index}`}
                    node={node}
                    isInline={schema.isInline}
                />
            ))}
        </div>
    )
}

const NEVER: Expression = { type: 'constant', value: false }

export function SchemaComponent({
    node: serverNode,
    isInline,
}: {
    node: ComponentNode
    isInline: boolean
}) {
    const isVisible = useCondition(serverNode.visibility)
    const disabledWhen = serverNode.props?.disabledWhen as
        Expression | null | undefined
    const isDisabledByCondition = useCondition(disabledWhen ?? NEVER)

    // A `When` disabled condition is evaluated in the browser, so the field is disabled without a request.
    const node = useMemo(
        () =>
            disabledWhen
                ? {
                      ...serverNode,
                      props: {
                          ...serverNode.props,
                          isDisabled:
                              Boolean(serverNode.props?.isContainerDisabled) ||
                              isDisabledByCondition,
                      },
                  }
                : serverNode,
        [serverNode, disabledWhen, isDisabledByCondition],
    )
    const Component = resolveComponent(node.type) ?? Missing

    if (node.kind === 'action' || node.kind === 'action-group') {
        return (
            <div
                className={classNames('fi-sc-action', {
                    'fi-hidden': !isVisible,
                })}
            >
                {isVisible && <Component node={node} />}
            </div>
        )
    }

    if (node.isLiberatedFromContainerGrid) {
        return isVisible ? (
            <div className="fi-sc-liberated">
                <Component node={node} />
            </div>
        ) : null
    }

    const WrapperTag = node.visibility && isVisible ? 'fieldset' : 'div'

    return (
        <WrapperTag
            {...(WrapperTag === 'fieldset' ? { role: 'none' } : {})}
            className={classNames(
                isInline ? null : node.gridColumn?.class,
                { 'fi-hidden': !isVisible },
                node.maxWidth,
                { 'fi-sc-visibility-fieldset': WrapperTag === 'fieldset' },
            )}
            style={isInline ? undefined : parseStyle(node.gridColumn?.style)}
        >
            {isVisible && (
                <div
                    className={classNames('fi-sc-component', {
                        'fi-grid-ctn': node.isGridContainer,
                    })}
                >
                    <Component node={node} />
                </div>
            )}
        </WrapperTag>
    )
}

export function ChildSchema({
    node,
    name = 'default',
}: {
    node: ComponentNode
    name?: string
}) {
    return <Schema schema={node.schemas?.[name]} />
}

/**
 * A child component rendered without the grid cell around it (as `Flex` and `UnorderedList` render their children),
 * shown or hidden by its client-side visibility condition.
 */
export function BareSchemaComponent({ node }: { node: ComponentNode }) {
    const isVisible = useCondition(node.visibility)
    const Component = resolveComponent(node.type) ?? Missing

    return isVisible ? <Component node={node} /> : null
}
