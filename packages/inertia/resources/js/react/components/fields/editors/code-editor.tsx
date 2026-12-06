// The code editor's content: CodeMirror 6, created by the shared core (`createCodeEditor()`), in this chunk.
import { useEffect, useRef } from 'react'
import { createCodeEditor } from '../../../../core/editors/code-editor.ts'
import { useFieldState } from '../../../context.tsx'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { useAccessibilityAttributes } from '../field-wrapper.tsx'
import { useLiveUpdates } from '../live.ts'

export default function CodeEditorContent({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | null>(node.statePath)
    const live = useLiveUpdates(node)
    const accessibility = useAccessibilityAttributes(node)
    const parent = useRef<HTMLDivElement>(null)
    const editor = useRef<ReturnType<typeof createCodeEditor> | null>(null)
    const latest = useRef({ state, live })
    latest.current = { state, live }

    useEffect(() => {
        editor.current = createCodeEditor({
            parent: parent.current!,
            props,
            accessibility,
            doc: state ?? '',
            onChange: (doc) => {
                const previous = latest.current.state
                setState(doc)
                latest.current.live.onChange(previous)
            },
            onBlur: () => latest.current.live.onBlur(),
        })

        return () => {
            editor.current?.destroy()
            editor.current = null
        }
    }, [props.isDisabled, props.language])

    // A state changed elsewhere (a server refresh, a reset) replaces the document.
    useEffect(() => {
        editor.current?.setDoc(state ?? '')
    }, [state])

    return (
        <div
            ref={parent}
            id={props.id}
            role="group"
            aria-labelledby={`${props.id}-label`}
            className="fi-async-component-content"
        />
    )
}
