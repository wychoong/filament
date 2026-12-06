import { useEffect, useRef, useState } from 'react'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { SortableItem, SortableList, withoutTabStop } from '../../sortable.tsx'
import { Action } from '../actions/action.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
} from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'
import {
    emptyKeyValueRow,
    keyValueRows,
    type KeyValueRow as Row,
    moveItem,
    reorderingMessage,
    rowsFromState,
    stateFromRows,
    withoutKeyValueRow,
} from '../../../core/fields.ts'

/**
 * A key-value field, with the markup of `KeyValue::toEmbeddedHtml()`: a table of key and value inputs, the
 * component's add, delete and reorder actions (run in the browser, as Alpine runs them), rows reorderable by dragging
 * the handle, from the handle with the keyboard, or with the hidden move up / move down buttons.
 */
export function KeyValue({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<unknown>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const [rows, setRows] = useState<Row[]>(() => keyValueRows(state))
    const [status, setStatus] = useState('')
    const lastWrittenState = useRef<string>(
        JSON.stringify(stateFromRows(rowsFromState(state))),
    )
    const isDisabled = Boolean(props.isDisabled)

    // State set from elsewhere (a hook, a reset) replaces the rows; the rows' own writes do not.
    useEffect(() => {
        const serialised = JSON.stringify(stateFromRows(rowsFromState(state)))

        if (serialised === lastWrittenState.current) {
            return
        }

        lastWrittenState.current = serialised
        setRows(keyValueRows(state))
    }, [state])

    const update = (nextRows: Row[]) => {
        setRows(nextRows)

        const nextState = stateFromRows(nextRows)
        lastWrittenState.current = JSON.stringify(nextState)
        setState(nextState)
        live.onChange(state)
    }

    const move = (from: number, to: number) => {
        if (to < 0 || to >= rows.length) {
            return
        }

        update(moveItem(rows, from, to))

        if (props.reordering) {
            setStatus(
                reorderingMessage(
                    props.reordering.moved,
                    rowLabel(rows[from]),
                    to + 1,
                    rows.length,
                ),
            )
        }
    }

    const rowLabel = (row: Row | undefined) =>
        row?.key || String(props.reordering?.row ?? '')
    const rowIds = rows.map((row) => String(row.id))

    return (
        <FieldWrapper
            node={node}
            className="fi-fo-key-value-wrp"
            labelTag="div"
        >
            <InputWrapper node={node} className="fi-fo-key-value">
                <div
                    role="group"
                    aria-describedby={
                        accessibilityAttributes['aria-describedby']
                    }
                    aria-labelledby={`${props.id}-label`}
                    className="fi-fo-key-value-table-ctn"
                >
                    <table
                        aria-labelledby={`${props.id}-label`}
                        id={props.id}
                        className="fi-fo-key-value-table"
                    >
                        <thead>
                            <tr>
                                {props.isReorderable && rows.length > 0 && (
                                    <th scope="col" className="fi-has-action">
                                        <span className="fi-sr-only">
                                            {props.reorderColumnLabel}
                                        </span>
                                    </th>
                                )}
                                <th scope="col">{props.keyLabel}</th>
                                <th scope="col">{props.valueLabel}</th>
                                {props.deleteAction && rows.length > 0 && (
                                    <th scope="col" className="fi-has-action">
                                        <span className="fi-sr-only">
                                            {props.actionsColumnLabel}
                                        </span>
                                    </th>
                                )}
                            </tr>
                        </thead>

                        <tbody>
                            <SortableList
                                ids={rowIds}
                                isEnabled={
                                    Boolean(props.isReorderable) &&
                                    !isDisabled &&
                                    rows.length > 1
                                }
                                getLabel={(id) =>
                                    rowLabel(
                                        rows.find(
                                            (row) => String(row.id) === id,
                                        ),
                                    )
                                }
                                // The move itself is announced by the field's status region.
                                messages={{
                                    position: props.reordering?.position,
                                }}
                                onReorder={(keys, draggedKey) =>
                                    move(
                                        rowIds.indexOf(draggedKey),
                                        keys.indexOf(draggedKey),
                                    )
                                }
                            >
                                {rows.map((row, index) => (
                                    <SortableItem
                                        key={row.id}
                                        id={String(row.id)}
                                    >
                                        {(sortable) => (
                                            <tr
                                                ref={sortable.itemRef}
                                                className={
                                                    sortable.isDragging
                                                        ? 'fi-sortable-ghost'
                                                        : undefined
                                                }
                                            >
                                                {props.isReorderable && (
                                                    <td className="fi-has-action">
                                                        <div className="fi-fo-key-value-table-row-sortable-handle">
                                                            <Action
                                                                node={
                                                                    props.reorderAction
                                                                }
                                                                onClick={() => {}}
                                                                elementProps={{
                                                                    ref: sortable.handleRef,
                                                                    ...withoutTabStop(
                                                                        sortable.handleAttributes,
                                                                    ),
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="fi-sr-only">
                                                            <button
                                                                type="button"
                                                                tabIndex={-1}
                                                                data-reorder-direction="up"
                                                                disabled={
                                                                    index === 0
                                                                }
                                                                onClick={() =>
                                                                    move(
                                                                        index,
                                                                        index -
                                                                            1,
                                                                    )
                                                                }
                                                            >
                                                                {
                                                                    props.moveUpLabel
                                                                }
                                                            </button>
                                                            <button
                                                                type="button"
                                                                tabIndex={-1}
                                                                data-reorder-direction="down"
                                                                disabled={
                                                                    index ===
                                                                    rows.length -
                                                                        1
                                                                }
                                                                onClick={() =>
                                                                    move(
                                                                        index,
                                                                        index +
                                                                            1,
                                                                    )
                                                                }
                                                            >
                                                                {
                                                                    props.moveDownLabel
                                                                }
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}

                                                <td>
                                                    <input
                                                        aria-label={
                                                            props.keyLabel
                                                        }
                                                        disabled={
                                                            !props.canEditKeys ||
                                                            isDisabled
                                                        }
                                                        placeholder={
                                                            props.keyPlaceholder ??
                                                            undefined
                                                        }
                                                        type="text"
                                                        value={row.key}
                                                        onChange={(event) =>
                                                            update(
                                                                rows.map(
                                                                    (
                                                                        candidate,
                                                                    ) =>
                                                                        candidate.id ===
                                                                        row.id
                                                                            ? {
                                                                                  ...candidate,
                                                                                  key: event
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : candidate,
                                                                ),
                                                            )
                                                        }
                                                        onBlur={live.onBlur}
                                                        className="fi-input"
                                                    />
                                                </td>

                                                <td>
                                                    <input
                                                        aria-label={
                                                            props.valueLabel
                                                        }
                                                        disabled={
                                                            !props.canEditValues ||
                                                            isDisabled
                                                        }
                                                        placeholder={
                                                            props.valuePlaceholder ??
                                                            undefined
                                                        }
                                                        type="text"
                                                        value={row.value}
                                                        onChange={(event) =>
                                                            update(
                                                                rows.map(
                                                                    (
                                                                        candidate,
                                                                    ) =>
                                                                        candidate.id ===
                                                                        row.id
                                                                            ? {
                                                                                  ...candidate,
                                                                                  value: event
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : candidate,
                                                                ),
                                                            )
                                                        }
                                                        onBlur={live.onBlur}
                                                        className="fi-input"
                                                    />
                                                </td>

                                                {props.deleteAction && (
                                                    <td className="fi-has-action">
                                                        <div>
                                                            <Action
                                                                node={
                                                                    props.deleteAction
                                                                }
                                                                onClick={() =>
                                                                    update(
                                                                        withoutKeyValueRow(
                                                                            rows,
                                                                            row.id,
                                                                        ),
                                                                    )
                                                                }
                                                            />
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        )}
                                    </SortableItem>
                                ))}
                            </SortableList>
                        </tbody>
                    </table>

                    {props.isReorderable && (
                        <span
                            className="fi-sr-only"
                            role="status"
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            {status}
                        </span>
                    )}

                    {props.addAction && (
                        <div className="fi-fo-key-value-add-action-ctn">
                            <Action
                                node={props.addAction}
                                onClick={() =>
                                    setRows([...rows, emptyKeyValueRow()])
                                }
                            />
                        </div>
                    )}
                </div>
            </InputWrapper>
        </FieldWrapper>
    )
}
