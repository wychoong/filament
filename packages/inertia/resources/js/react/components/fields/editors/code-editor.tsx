// CodeMirror 6 for the code editor field, with the editor setup and language packs of Filament's `code-editor.js`.
import { indentWithTab } from '@codemirror/commands'
import { cpp } from '@codemirror/lang-cpp'
import { css } from '@codemirror/lang-css'
import { go } from '@codemirror/lang-go'
import { html } from '@codemirror/lang-html'
import { java } from '@codemirror/lang-java'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { php } from '@codemirror/lang-php'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'
import { xml } from '@codemirror/lang-xml'
import { yaml } from '@codemirror/lang-yaml'
import { Annotation, Compartment, EditorState } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { keymap } from '@codemirror/view'
import { basicSetup, EditorView } from 'codemirror-v6'
import { useEffect, useRef } from 'react'
import { useFieldState } from '../../../context.tsx'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { plainText } from '../../../utilities.tsx'
import { useAccessibilityAttributes } from '../field-wrapper.tsx'
import { useLiveUpdates } from '../live.ts'

const languages: Record<string, () => any> = {
    cpp,
    css,
    go,
    html,
    java,
    javascript,
    json,
    markdown,
    php,
    python,
    sql,
    xml,
    yaml,
}

/** Marks a change that applies a state set elsewhere, so it is not sent back as an edit. */
const External = Annotation.define<boolean>()

const isDark = () => document.documentElement.classList.contains('dark')

export default function CodeEditorContent({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | null>(node.statePath)
    const live = useLiveUpdates(node)
    const accessibility = useAccessibilityAttributes(node)
    const parent = useRef<HTMLDivElement>(null)
    const view = useRef<EditorView | null>(null)
    const latest = useRef({ state, live })
    latest.current = { state, live }

    useEffect(() => {
        const theme = new Compartment()
        const language =
            props.language && languages[props.language]
                ? languages[props.language]()
                : []
        const label = plainText(props.label)

        view.current = new EditorView({
            parent: parent.current!,
            state: EditorState.create({
                doc: state ?? '',
                extensions: [
                    basicSetup,
                    keymap.of([indentWithTab]),
                    EditorView.contentAttributes.of(
                        Object.fromEntries(
                            Object.entries({
                                'aria-label': label || null,
                                ...accessibility,
                            }).filter(([, value]) => value),
                        ) as Record<string, string>,
                    ),
                    ...(props.canWrap ? [EditorView.lineWrapping] : []),
                    EditorState.readOnly.of(Boolean(props.isDisabled)),
                    EditorView.editable.of(!props.isDisabled),
                    EditorView.updateListener.of((update) => {
                        if (
                            !update.docChanged ||
                            update.transactions.some((transaction) =>
                                transaction.annotation(External),
                            )
                        ) {
                            return
                        }

                        const previous = latest.current.state
                        setState(update.state.doc.toString())
                        latest.current.live.onChange(previous)
                    }),
                    EditorView.domEventHandlers({
                        blur: () => latest.current.live.onBlur(),
                    }),
                    language,
                    theme.of(isDark() ? [oneDark] : []),
                ],
            }),
        })

        // The theme follows the `dark` class on `<html>`, as Filament's component does.
        const observer = new MutationObserver(() =>
            view.current?.dispatch({
                effects: theme.reconfigure(isDark() ? [oneDark] : []),
            }),
        )
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class'],
        })

        return () => {
            observer.disconnect()
            view.current?.destroy()
            view.current = null
        }
    }, [props.isDisabled, props.language])

    // A state changed elsewhere (a server refresh, a reset) replaces the document.
    useEffect(() => {
        const current = view.current

        if (!current || current.state.doc.toString() === (state ?? '')) {
            return
        }

        current.dispatch({
            changes: {
                from: 0,
                to: current.state.doc.length,
                insert: state ?? '',
            },
            annotations: External.of(true),
        })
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
