import { useState, type KeyboardEvent } from 'react'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, isFilled, parseStyle, plainText } from '../../utilities.tsx'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
    useInlineAffixes,
} from './field-wrapper.tsx'
import { splitTags } from '../../../core/fields.ts'
import { SortableItem, SortableList, withoutRole } from '../../sortable.tsx'
import { useLiveUpdates } from './live.ts'



/**
 * A tags input, with the markup of `TagsInput::toEmbeddedHtml()`: the text input, the suggestions as a `<datalist>`,
 * and the tags as badges with delete buttons, reorderable by dragging when `reorderable()`.
 */
export function TagsInput({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string[] | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const { hasInlinePrefix, hasInlineSuffix } = useInlineAffixes(node)
    const [newTag, setNewTag] = useState('')
    const [announcement, setAnnouncement] = useState('')
    const tags = Array.isArray(state) ? state.map(String) : []
    const splitKeys: string[] = props.splitKeys ?? []
    const isDisabled = Boolean(props.isDisabled)

    const update = (next: string[]) => {
        setState(next)
        live.onChange(state)
        live.onBlur()
    }

    const addTags = (text: string) => {
        const additions = splitTags(text, splitKeys).filter(
            (tag) => !tags.includes(tag),
        )

        setNewTag('')

        if (additions.length === 0) {
            return
        }

        update([...tags, ...additions])
        setAnnouncement(
            String(props.tagAddedMessage ?? '').replace(
                ':tag',
                additions.join(', '),
            ),
        )
    }

    const deleteTag = (tag: string) => {
        update(tags.filter((existing) => existing !== tag))
        setAnnouncement(
            String(props.tagRemovedMessage ?? '').replace(':tag', tag),
        )
    }

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        const key = event.key === ' ' ? 'Space' : event.key

        if (key === 'Enter' || splitKeys.includes(key)) {
            if (newTag.trim() === '' && key !== 'Enter') {
                return
            }

            event.preventDefault()
            addTags(newTag)

            return
        }

        if (key === 'Backspace' && newTag === '' && tags.length > 0) {
            deleteTag(tags[tags.length - 1])
        }
    }

    const suggestions: string[] = (props.suggestions ?? []).filter(
        (suggestion: string) => !tags.includes(suggestion),
    )

    return (
        <FieldWrapper node={node} className="fi-fo-tags-input-wrp">
            <InputWrapper
                node={node}
                className={classNames('fi-fo-tags-input', {
                    'fi-disabled': isDisabled,
                })}
            >
                <div
                    role="group"
                    aria-describedby={
                        accessibilityAttributes['aria-describedby']
                    }
                    aria-label={
                        isFilled(props.label)
                            ? plainText(props.label)
                            : undefined
                    }
                >
                    {!(isDisabled && tags.length > 0) && (
                        <input
                            aria-describedby={
                                accessibilityAttributes['aria-describedby']
                            }
                            autoComplete="off"
                            autoFocus={props.isAutofocused}
                            disabled={isDisabled}
                            id={props.id}
                            list={`${props.id}-suggestions`}
                            placeholder={
                                isFilled(props.placeholder)
                                    ? plainText(props.placeholder)
                                    : undefined
                            }
                            type="text"
                            className={classNames('fi-input', {
                                'fi-input-has-inline-prefix': hasInlinePrefix,
                                'fi-input-has-inline-suffix': hasInlineSuffix,
                            })}
                            value={newTag}
                            onChange={(event) => {
                                const text = event.target.value

                                // A suggestion picked from the datalist is added at once.
                                if (
                                    (
                                        event.nativeEvent as InputEvent
                                    ).inputType ===
                                        'insertReplacementText' ||
                                    ((
                                        event.nativeEvent as InputEvent
                                    ).inputType === undefined &&
                                        suggestions.includes(text))
                                ) {
                                    addTags(text)

                                    return
                                }

                                // Text that holds a split character (typed fast, pasted or filled in) is split at once.
                                if (
                                    splitKeys.some(
                                        (key) =>
                                            key.length === 1 &&
                                            text.includes(key),
                                    ) ||
                                    (splitKeys.includes('Space') &&
                                        text.includes(' '))
                                ) {
                                    addTags(text)

                                    return
                                }

                                setNewTag(text)
                            }}
                            onKeyDown={onKeyDown}
                            onBlur={() => addTags(newTag)}
                            onPaste={(event) => {
                                const text = event.clipboardData.getData('text')

                                if (splitTags(text, splitKeys).length > 1) {
                                    event.preventDefault()
                                    addTags(text)
                                }
                            }}
                        />
                    )}

                    <div aria-live="polite" className="fi-sr-only">
                        {announcement}
                    </div>

                    <datalist id={`${props.id}-suggestions`}>
                        {suggestions.map((suggestion) => (
                            <option key={suggestion} value={suggestion} />
                        ))}
                    </datalist>

                    {tags.length > 0 && (
                        <div className="fi-fo-tags-input-tags-ctn">
                            <SortableList
                                ids={tags}
                                isEnabled={
                                    Boolean(props.isReorderable) &&
                                    !isDisabled &&
                                    tags.length > 1 &&
                                    new Set(tags).size === tags.length
                                }
                                strategy="grid"
                                onReorder={(keys) => update(keys)}
                            >
                            {tags.map((tag, index) => (
                                <SortableItem key={`${tag}-${index}`} id={tag}>
                                {(sortable) => (
                                <span
                                    ref={(element) => {
                                        sortable.itemRef(element)
                                        sortable.handleRef(element)
                                    }}
                                    className={classNames(props.badgeClass, {
                                        'fi-sortable-ghost': sortable.isDragging,
                                    })}
                                    style={{
                                        ...parseStyle(props.badgeStyle),
                                        ...sortable.itemStyle,
                                    }}
                                    {...withoutRole(sortable.handleAttributes)}
                                    {...sortable.pointerListeners}
                                    {...sortable.keyboardListeners}
                                >
                                    <span className="fi-badge-label-ctn">
                                        <span className="fi-badge-label">
                                            {props.tagPrefix}
                                            <span>{tag}</span>
                                            {props.tagSuffix}
                                        </span>
                                    </span>

                                    {!isDisabled && (
                                        <button
                                            type="button"
                                            aria-label={`${props.deleteLabel}: ${tag}`}
                                            className="fi-badge-delete-btn"
                                            onClick={(event) => {
                                                event.stopPropagation()
                                                deleteTag(tag)
                                            }}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="fi-badge-delete-btn-icon"
                                            />
                                        </button>
                                    )}
                                </span>
                                )}
                                </SortableItem>
                            ))}
                            </SortableList>
                        </div>
                    )}
                </div>
            </InputWrapper>
        </FieldWrapper>
    )
}
