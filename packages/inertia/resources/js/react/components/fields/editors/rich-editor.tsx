// TipTap for the rich editor field, with Filament's own extensions (`rich-editor/extensions.js`, imported as it is and
// configured with the field's options). The toolbar is the field's tools as data; each button runs the JavaScript
// its PHP tool defines (`jsHandler()`, such as `$getEditor()?.chain().focus().toggleBold().run()`) against this
// editor, and is active when its key (or `activeJsExpression()`) is active, as Blade binds them.
import { Editor } from '@tiptap/core'
import { useEffect, useRef, useState } from 'react'
import getExtensions from '../../../../../../../forms/resources/js/components/rich-editor/extensions.js'
import { useFieldState } from '../../../context.tsx'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { classNames, plainText } from '../../../utilities.tsx'
import { Icon } from '../../icon.tsx'
import { Tooltip } from '../../tooltip.tsx'
import { useAccessibilityAttributes } from '../field-wrapper.tsx'
import { useLiveUpdates } from '../live.ts'

type Tool = {
    name: string
    label: string | null
    isLabelHidden: boolean
    icon: string | null
    jsHandler: string | null
    activeKey: string
    activeOptions: Record<string, unknown>
    activeJsExpression: string | null
    isToggle: boolean
    hasActiveStyling: boolean
    isDisabledWhenNotActive: boolean
    attributes: { class: string | null; style: string | null }
}

const emptyDocument = { type: 'doc', content: [] }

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

        getExtensions({
            acceptedFileTypes: null,
            canAttachFiles: false,
            customExtensionUrls: [],
            hasResizableImages: Boolean(props.hasResizableImages),
            key: node.key,
            linkProtocols: props.linkProtocols ?? [],
            mentions: [],
            mergeTags: {},
            placeholder: props.placeholder,
            statePath: node.statePath,
            textColors: props.textColors ?? {},
        } as any).then((extensions: any[]) => {
            if (isCancelled || !content.current) {
                return
            }

            const instance = new Editor({
                element: content.current,
                extensions,
                content:
                    state && typeof state === 'object'
                        ? state
                        : (state ?? emptyDocument),
                editable: !props.isDisabled,
                editorProps: {
                    attributes: Object.fromEntries(
                        Object.entries({
                            'aria-label': plainText(props.label) || null,
                            ...accessibility,
                        }).filter(([, value]) => value),
                    ) as Record<string, string>,
                },
                onUpdate: ({ editor: updated }) => {
                    const previous = latest.current.state
                    setState(updated.getJSON())
                    latest.current.live.onChange(previous)
                },
                onTransaction: () => setUpdatedAt(Date.now()),
                onBlur: () => latest.current.live.onBlur(),
            })

            editor.current = instance
            setIsLoading(false)
        })

        return () => {
            isCancelled = true
            editor.current?.destroy()
            editor.current = null
        }
    }, [props.isDisabled])

    // A state changed elsewhere (a server refresh, a reset) replaces the document.
    useEffect(() => {
        const current = editor.current

        if (!current || !state || typeof state !== 'object') {
            return
        }

        if (JSON.stringify(current.getJSON()) !== JSON.stringify(state)) {
            current.commands.setContent(state, { emitUpdate: false })
        }
    }, [state])

    const $getEditor = () => editor.current

    const isActive = (tool: Tool): boolean => {
        if (!editor.current) {
            return false
        }

        try {
            return tool.activeJsExpression
                ? Boolean(
                      new Function(
                          '$getEditor',
                          'editorUpdatedAt',
                          `return (${tool.activeJsExpression})`,
                      )($getEditor, true),
                  )
                : editor.current.isActive(tool.activeKey, tool.activeOptions)
        } catch {
            return false
        }
    }

    const run = (tool: Tool, element: HTMLElement) => {
        if (!tool.jsHandler) {
            return
        }

        const mountToolAction = () =>
            console.warn(
                `The rich editor tool [${tool.name}] opens an action, which the React front end does not support yet.`,
            )

        new Function(
            '$getEditor',
            'mountToolAction',
            'editorSelection',
            '$el',
            tool.jsHandler,
        )(
            $getEditor,
            mountToolAction,
            editor.current?.state.selection.toJSON(),
            element,
        )
    }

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
