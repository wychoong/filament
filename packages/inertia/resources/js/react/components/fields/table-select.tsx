import { useEffect, useRef, useState } from 'react'
import {
    createTableSelect,
    modalTableSelectLabels,
} from '../../../core/table-select.ts'
import {
    PageContext,
    useFieldState,
    useModalLevel,
    usePage,
} from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    textProps,
} from '../../utilities.tsx'
import { Action } from '../actions/action.tsx'
import { Table, type TableNode } from '../table/table.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

type TableSelectTable = TableNode & {
    icons?: Record<string, never>
}

/**
 * A table select (`TableSelect::toEmbeddedHtml()`): the field's table, rendered with the page table's component,
 * whose search, sort, filters, page and records per page are kept here, in React state, and sent with each request
 * for the table through the page's `component` endpoint (`getTableForJs($tableState)`), so nothing goes in the URL.
 * The selection is the field's own state: a list for `multiple()`, at most `maxItems()` records, or one key.
 */
export function TableSelect({ node }: FilamentComponentProps) {
    const props = node.props
    const page = usePage()
    const nestingIndex = useModalLevel()
    const [state, setState] = useFieldState<unknown>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const [table, setTable] = useState<TableSelectTable | null>(props.table)
    const nodeKey = useRef(node.key)
    nodeKey.current = node.key
    const [tableSelect] = useState(() =>
        createTableSelect<TableSelectTable>({
            callMethod: (method, args, signal) =>
                page.callComponentMethod<TableSelectTable | null>(
                    nodeKey.current ?? '',
                    method,
                    args,
                    nestingIndex,
                    signal,
                ),
            onTable: setTable,
        }),
    )

    // A page response re-renders the field with its default table state; the state typed here is kept.
    useEffect(() => {
        if (!tableSelect.hasOwnState()) {
            setTable(props.table)
        }
    }, [props.table])

    if (!table) {
        return null
    }

    const isDisabled = Boolean(props.isDisabled)

    return (
        <FieldWrapper node={node} labelTag="div">
            <div
                id={props.id}
                role="group"
                aria-labelledby={`${props.id}-label`}
                aria-describedby={accessibilityAttributes['aria-describedby']}
                className={classNames(props.extraAttributes?.class)}
                style={parseStyle(props.extraAttributes?.style)}
            >
                <PageContext.Provider
                    value={{
                        ...page,
                        icons: { ...page.icons, ...table.icons },
                    }}
                >
                    <Table
                        table={table}
                        controller={tableSelect.controller({
                            state,
                            setState: (next) => {
                                setState(next)
                                live.onChange(state)
                            },
                            isMultiple: Boolean(props.isMultiple),
                            maxItems: props.maxItems ?? null,
                            isDisabled,
                        })}
                    />
                </PageContext.Provider>
            </div>
        </FieldWrapper>
    )
}

/**
 * A modal table select (`ModalTableSelect::toEmbeddedHtml()`): the selected records' labels (as badges with
 * `badge()`), or the placeholder, and the select action, which opens the modal holding the `TableSelect` through
 * the page's action requests; choosing records there and confirming sets this field's state.
 */
export function ModalTableSelect({ node }: FilamentComponentProps) {
    const props = node.props
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const labels = modalTableSelectLabels(props)

    return (
        <FieldWrapper node={node} labelTag="div">
            <div
                id={props.id}
                role="group"
                aria-labelledby={`${props.id}-label`}
                aria-describedby={accessibilityAttributes['aria-describedby']}
                className={classNames(
                    props.extraAttributes?.class,
                    'fi-fo-modal-table-select',
                    {
                        'fi-fo-modal-table-select-disabled': props.isDisabled,
                        'fi-fo-modal-table-select-multiple': props.isMultiple,
                    },
                )}
                style={parseStyle(props.extraAttributes?.style)}
            >
                {labels.length > 0 ? (
                    props.isMultiple && props.hasBadges ? (
                        <div className="fi-fo-modal-table-select-badges-ctn">
                            {labels.map((label: unknown, index: number) => (
                                <Badge
                                    key={index}
                                    label={label}
                                    className={props.badgeClass}
                                />
                            ))}
                        </div>
                    ) : (
                        <div>
                            {props.hasBadges ? (
                                <Badge
                                    label={labels[0]}
                                    className={props.badgeClass}
                                />
                            ) : (
                                labels.map((label: unknown, index: number) => (
                                    <span key={index}>
                                        <span {...textProps(label as never)} />
                                        {index < labels.length - 1 && ', '}
                                    </span>
                                ))
                            )}
                        </div>
                    )
                ) : (
                    isFilled(props.placeholder) && (
                        <div
                            className="fi-fo-modal-table-select-placeholder"
                            {...textProps(props.placeholder)}
                        />
                    )
                )}

                {props.selectAction && (
                    <div>
                        <Action node={props.selectAction} />
                    </div>
                )}
            </div>
        </FieldWrapper>
    )
}

function Badge({ label, className }: { label: unknown; className: string }) {
    return (
        <span className={className}>
            <span className="fi-badge-label-ctn">
                <span
                    className="fi-badge-label"
                    {...textProps(label as never)}
                />
            </span>
        </span>
    )
}

export const tableSelectComponents = {
    'filament-forms::components.table-select': TableSelect,
    'filament-forms::components.modal-table-select': ModalTableSelect,
}
