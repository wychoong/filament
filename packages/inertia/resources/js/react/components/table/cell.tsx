import { Link } from '@inertiajs/react'
import type { ComponentType, CSSProperties } from 'react'
import { usePage } from '../../context.tsx'
import { resolveComponent } from '../../registry.tsx'
import { classNames } from '../../utilities.tsx'
import { MissingView } from '../missing.tsx'
import type { CellNode, ColumnComponentProps, ColumnNode } from './columns.tsx'

/**
 * A cell, as `Column::renderInTableCell()` renders it: the column's component (looked up by the column's
 * view name, or the "not available" placeholder) inside a link to the column's or record's URL, a button
 * that mounts the column's or record's action, or a `div`.
 */
export function Cell({
    cell,
    column,
    className: extraClassName,
    style,
}: {
    cell: CellNode
    column: ColumnNode
    /** Classes of the element placing the column in a columns layout (its grid column, growing, breakpoints). */
    className?: string | null
    style?: CSSProperties
}) {
    const { mountAction } = usePage()
    const ColumnComponent = resolveComponent(
        column.type,
    ) as ComponentType<ColumnComponentProps> | null
    const isInteractive = Boolean(cell.url || cell.action)

    const content = ColumnComponent ? (
        <ColumnComponent
            node={{
                type: column.type,
                kind: 'column',
                key: column.name,
                statePath: null,
                visibility: null,
                props: cell.props,
                schemas: {},
            }}
            column={column}
            cell={cell}
            isInteractive={isInteractive}
        />
    ) : (
        <MissingView view={column.type} />
    )

    const className = classNames('fi-ta-col', extraClassName, {
        'fi-ta-col-has-column-url': cell.hasColumnUrl,
    })

    if (cell.url) {
        if (cell.shouldOpenUrlInNewTab) {
            return (
                <a
                    href={cell.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={className}
                    style={style}
                >
                    {content}
                </a>
            )
        }

        // The URL of a record of the same panel is visited through Inertia; others load the page.
        return (
            <Link href={cell.url} className={className} style={style}>
                {content}
            </Link>
        )
    }

    if (cell.action) {
        const action = cell.action

        return (
            <button
                type="button"
                className={className}
                style={style}
                onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    // Whether it has a modal is not known here: the server runs it when it has none.
                    mountAction(action, true)
                }}
            >
                {content}
            </button>
        )
    }

    return (
        <div className={className} style={style}>
            {content}
        </div>
    )
}
