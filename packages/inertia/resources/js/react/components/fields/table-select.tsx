import { useEffect, useRef, useState } from 'react'
import type { QueryValue } from '../../../core/table.ts'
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

function keysOf(state: unknown): string[] {
    if (Array.isArray(state)) {
        return state.filter((key) => key !== null && key !== '').map(String)
    }

    return state === null || state === undefined || state === ''
        ? []
        : [String(state)]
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
    const tableState = useRef<Record<string, QueryValue | undefined>>({})
    const request = useRef<AbortController | null>(null)

    // A page response re-renders the field with its default table state; the state typed here is kept.
    useEffect(() => {
        if (Object.keys(tableState.current).length === 0) {
            setTable(props.table)
        }
    }, [props.table])

    const load = (onFinish?: () => void) => {
        request.current?.abort()
        const controller = new AbortController()
        request.current = controller

        page.callComponentMethod<TableSelectTable | null>(
            node.key ?? '',
            'getTableForJs',
            {
                tableState: Object.fromEntries(
                    Object.entries(tableState.current).filter(
                        ([, value]) => value !== null && value !== undefined,
                    ),
                ),
            },
            nestingIndex,
            controller.signal,
        )
            .then((response) => {
                if (response.result) {
                    setTable(response.result)
                }
            })
            .catch(() => {})
            .finally(() => onFinish?.())
    }

    if (!table) {
        return null
    }

    const selected = keysOf(state)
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
                        controller={{
                            visit: (changes) => {
                                tableState.current = {
                                    ...tableState.current,
                                    ...changes,
                                }
                                load()
                            },
                            reload: (onFinish) => load(onFinish),
                            selected,
                            setSelected: (keys) => {
                                setState(
                                    props.isMultiple ? keys : (keys[0] ?? null),
                                )
                                live.onChange(state)
                            },
                            maxSelectable: props.isMultiple
                                ? (props.maxItems ?? null)
                                : 1,
                            isSelectionDisabled: isDisabled,
                        }}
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
    const labels = props.isMultiple
        ? (props.optionLabels ?? [])
        : isFilled(props.optionLabel)
          ? [props.optionLabel]
          : []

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
