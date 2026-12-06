// The rich editor's content: TipTap with Filament's extensions, created by the shared core (`createRichEditor()`), in
// this chunk, and the toolbar of the field's tools.
import type { Editor } from '@tiptap/core'
import { useEffect, useRef, useState } from 'react'
import {
    applyRichEditorState,
    createRichEditor,
    isRichToolActive,
    runRichTool,
    type RichEditorTool as Tool,
} from '../../../../core/editors/rich-editor.ts'
import { useFieldState } from '../../../context.tsx'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { classNames } from '../../../utilities.tsx'
import { Icon } from '../../icon.tsx'
import { Tooltip } from '../../tooltip.tsx'
import { useAccessibilityAttributes } from '../field-wrapper.tsx'
import { useLiveUpdates } from '../live.ts'

export default function RichEditorContent({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<
        Record<string, unknown> | string | null
    >(node.statePath)
    const live = useLiveUpdates(node)
    const accessibility = useAccessibilityAttributes(node)
    const content = useRef<HTMLDivElement>(null)
    const editor = useRef<Editor | null>(null)
    const [, setUpdatedAt] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const latest = useRef({ state, live })
    latest.current = { state, live }

    useEffect(() => {
        let isCancelled = false

        void createRichEditor({
            element: content.current!,
            props,
            componentKey: node.key,
            statePath: node.statePath,
            accessibility,
            state,
            onUpdate: (document) => {
                const previous = latest.current.state
                setState(document)
                latest.current.live.onChange(previous)
            },
            onTransaction: () => setUpdatedAt(Date.now()),
            onBlur: () => latest.current.live.onBlur(),
            isCancelled: () => isCancelled || !content.current,
        }).then((instance) => {
            if (instance) {
                editor.current = instance
                setIsLoading(false)
            }
        })

        return () => {
            isCancelled = true
            editor.current?.destroy()
            editor.current = null
        }
    }, [props.isDisabled])

    // A state changed elsewhere (a server refresh, a reset) replaces the document.
    useEffect(() => {
        applyRichEditorState(editor.current, state)
    }, [state])

    const isActive = (tool: Tool): boolean =>
        isRichToolActive(editor.current, tool)

    const run = (tool: Tool, element: HTMLElement) =>
        runRichTool(editor.current, tool, element, 'React')

    const toolbar = (props.toolbar ?? []) as Tool[][]

    return (
        <div
            aria-labelledby={`${props.id}-label`}
            id={props.id}
            role="group"
            inert={isLoading || undefined}
            className="fi-async-component-content"
        >
            <>
                {toolbar.length > 0 && (
                    <div
                        className={classNames('fi-fo-rich-editor-toolbar', {
                            'fi-fo-rich-editor-sticky-toolbar':
                                props.hasStickyToolbar,
                        })}
                        data-rich-editor-toolbar="main"
                        role="toolbar"
                        aria-label={props.toolbarLabel}
                    >
                        {toolbar.map((group, groupIndex) => (
                            <div
                                key={groupIndex}
                                className="fi-fo-rich-editor-toolbar-group"
                            >
                                {group.map((tool) => {
                                    const active = isActive(tool)
                                    const button = (
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            data-rich-editor-tool={tool.name}
                                            aria-label={tool.label ?? undefined}
                                            aria-pressed={
                                                tool.isToggle
                                                    ? active
                                                        ? 'true'
                                                        : 'false'
                                                    : undefined
                                            }
                                            disabled={
                                                tool.isDisabledWhenNotActive
                                                    ? !active
                                                    : undefined
                                            }
                                            className={classNames(
                                                tool.attributes.class,
                                                {
                                                    'fi-active':
                                                        tool.hasActiveStyling &&
                                                        active,
                                                },
                                            )}
                                            onMouseDown={(event) =>
                                                event.preventDefault()
                                            }
                                            onClick={(event) =>
                                                run(tool, event.currentTarget)
                                            }
                                        >
                                            <Icon icon={tool.icon} />
                                            {!tool.isLabelHidden && (
                                                <span className="fi-fo-rich-editor-tool-label">
                                                    {tool.label}
                                                </span>
                                            )}
                                        </button>
                                    )

                                    return tool.isLabelHidden && tool.label ? (
                                        <Tooltip
                                            key={tool.name}
                                            content={tool.label}
                                            render={button}
                                        />
                                    ) : (
                                        <span
                                            key={tool.name}
                                            style={{ display: 'contents' }}
                                        >
                                            {button}
                                        </span>
                                    )
                                })}
                            </div>
                        ))}
                    </div>
                )}

                <div className={props.mainClass ?? 'fi-fo-rich-editor-main'}>
                    <div
                        ref={content}
                        className="fi-fo-rich-editor-content fi-prose"
                    />
                </div>
            </>
        </div>
    )
}
