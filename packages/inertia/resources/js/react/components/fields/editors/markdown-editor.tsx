// The markdown editor's content: EasyMDE, created by the shared core (`createMarkdownEditor()`), in this chunk.
import { useEffect, useRef } from 'react'
import { createMarkdownEditor } from '../../../../core/editors/markdown-editor.ts'
import { useFieldState } from '../../../context.tsx'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { useLiveUpdates } from '../live.ts'

export default function MarkdownEditorContent({
    node,
}: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | null>(node.statePath)
    const live = useLiveUpdates(node)
    const textarea = useRef<HTMLTextAreaElement>(null)
    const editor = useRef<ReturnType<typeof createMarkdownEditor> | null>(null)
    const latest = useRef({ state, live })
    latest.current = { state, live }

    useEffect(() => {
        editor.current = createMarkdownEditor({
            textarea: textarea.current!,
            props,
            value: state,
            onChange: (value) => {
                const previous = latest.current.state
                setState(value)
                latest.current.live.onChange(previous)
            },
            onBlur: () => latest.current.live.onBlur(),
        })

        return () => {
            editor.current?.destroy()
            editor.current = null
        }
    }, [])

    useEffect(() => {
        editor.current?.setValue(state)
    }, [state])

    return (
        <div
            id={props.id}
            role="group"
            aria-labelledby={`${props.id}-label`}
            className="fi-async-component-content"
        >
            <textarea ref={textarea} />
        </div>
    )
}
