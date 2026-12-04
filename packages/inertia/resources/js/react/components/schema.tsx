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

export function SchemaComponent({
    node,
    isInline,
}: {
    node: ComponentNode
    isInline: boolean
}) {
    const isVisible = useCondition(node.visibility)
    const Component = resolveComponent(node.type) ?? Missing

    if (node.type === 'action' || node.type === 'action-group') {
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
