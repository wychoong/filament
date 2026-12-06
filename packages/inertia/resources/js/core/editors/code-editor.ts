// CodeMirror 6 for the code editor field, with the editor setup and language packs of Filament's `code-editor.js`,
// loaded on demand (a chunk of each bundle).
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
import { plainText } from '../text.ts'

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

/**
 * Creates the code editor in its element: basic setup, Tab indents, the field's label and accessibility attributes on
 * the content, wrapping, read-only when disabled, the language pack, and the One Dark theme following the `dark` class
 * on `<html>`. Edits go to `onChange()`; `setDoc()` applies a state changed elsewhere without echoing it back.
 */
export function createCodeEditor({
    parent,
    props,
    accessibility,
    doc,
    onChange,
    onBlur,
}: {
    parent: HTMLElement
    props: Record<string, any>
    accessibility: Record<string, string | undefined>
    doc: string
    onChange: (doc: string) => void
    onBlur: () => void
}) {
    const theme = new Compartment()
    const language =
        props.language && languages[props.language]
            ? languages[props.language]()
            : []
    const label = plainText(props.label)

    const view = new EditorView({
        parent,
        state: EditorState.create({
            doc,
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

                    onChange(update.state.doc.toString())
                }),
                EditorView.domEventHandlers({ blur: () => onBlur() }),
                language,
                theme.of(isDark() ? [oneDark] : []),
            ],
        }),
    })

    // The theme follows the `dark` class on `<html>`, as Filament's component does.
    const observer = new MutationObserver(() =>
        view.dispatch({
            effects: theme.reconfigure(isDark() ? [oneDark] : []),
        }),
    )
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
    })

    return {
        /** A state changed elsewhere (a server refresh, a reset) replaces the document. */
        setDoc: (next: string) => {
            if (view.state.doc.toString() === next) {
                return
            }

            view.dispatch({
                changes: { from: 0, to: view.state.doc.length, insert: next },
                annotations: External.of(true),
            })
        },
        destroy: () => {
            observer.disconnect()
            view.destroy()
        },
    }
}
