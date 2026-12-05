// EasyMDE (CodeMirror 5) for the markdown editor field. Filament's `markdown-editor.js` is imported as it is: it sets
// up CodeMirror and EasyMDE, and its toolbar configuration (`getToolbar()`) builds the toolbar from the field's
// buttons and translations, so the buttons and their labels are Filament's own.
import markdownEditorFormComponent from '../../../../../../../forms/resources/js/components/markdown-editor.js'
import { useEffect, useRef } from 'react'
import { useFieldState } from '../../../context.tsx'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { plainText } from '../../../utilities.tsx'
import { useLiveUpdates } from '../live.ts'

declare const EasyMDE: any

export default function MarkdownEditorContent({
    node,
}: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | null>(node.statePath)
    const live = useLiveUpdates(node)
    const textarea = useRef<HTMLTextAreaElement>(null)
    const editor = useRef<any>(null)
    const latest = useRef({ state, live })
    latest.current = { state, live }

    useEffect(() => {
        const configuration = markdownEditorFormComponent({
            canAttachFiles: false,
            label: plainText(props.label),
            maxHeight: props.maxHeight,
            minHeight: props.minHeight,
            placeholder: props.placeholder,
            state,
            toolbarButtons: props.toolbarButtons ?? [],
            translations: props.translations ?? {},
        } as any)

        const instance = new (window as any).EasyMDE({
            autoDownloadFontAwesome: false,
            autoRefresh: true,
            autoSave: false,
            element: textarea.current,
            initialValue: state ?? '',
            maxHeight: props.maxHeight,
            minHeight: props.minHeight ?? '3rem',
            placeholder: props.placeholder,
            previewImagesInEditor: true,
            shortcuts: { togglePreview: null, toggleSideBySide: null },
            spellChecker: false,
            status: false,
            toolbar: configuration.getToolbar(),
            uploadImage: false,
        })

        editor.current = instance

        const label = plainText(props.label)

        if (label) {
            instance.codemirror
                .getInputField()
                ?.setAttribute('aria-label', label)
        }

        instance.codemirror.setOption(
            'direction',
            document.documentElement?.dir ?? 'ltr',
        )
        instance.codemirror.on(
            'change',
            (_: unknown, change: { origin?: string }) => {
                if (change.origin === 'setValue') {
                    return
                }

                const previous = latest.current.state
                setState(instance.value())
                latest.current.live.onChange(previous)
            },
        )
        instance.codemirror.on('blur', () => latest.current.live.onBlur())

        return () => {
            instance.toTextArea()
            editor.current = null
        }
    }, [])

    useEffect(() => {
        if (editor.current && (state ?? '') !== editor.current.value()) {
            editor.current.value(state ?? '')
        }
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
