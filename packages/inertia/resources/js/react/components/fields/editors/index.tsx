import { lazy, Suspense } from 'react'
import type { FilamentComponentProps } from '../../../registry.tsx'
import { classNames, parseStyle } from '../../../utilities.tsx'
import { FieldWrapper, InputWrapper } from '../field-wrapper.tsx'

// Each editor's library (TipTap with Filament's extensions, EasyMDE with CodeMirror 5, CodeMirror 6 with its
// language packs) is in its own chunk, loaded when a field of that kind is shown.
const RichEditorContent = lazy(() => import('./rich-editor.tsx'))
const MarkdownEditorContent = lazy(() => import('./markdown-editor.tsx'))
const CodeEditorContent = lazy(() => import('./code-editor.tsx'))

/**
 * The loading state of an editor's async component (`fi-async-component`), shown while its chunk loads.
 */
function Loading() {
    return <div className="fi-loading-placeholder-content" />
}

/**
 * `RichEditor`, with the markup of its `toEmbeddedHtml()`: a group with the toolbar and the editable content.
 */
export function RichEditor({ node }: FilamentComponentProps) {
    const attributes = node.props.wrapperAttributes ?? {}

    return (
        <FieldWrapper node={node} labelTag="div">
            <InputWrapper
                node={node}
                className={attributes.class}
                style={parseStyle(attributes.style)}
            >
                <Suspense fallback={<Loading />}>
                    <RichEditorContent node={node} />
                </Suspense>
            </InputWrapper>
        </FieldWrapper>
    )
}

/**
 * `MarkdownEditor`: EasyMDE inside the input wrapper, or, when disabled, the state rendered as sanitised HTML.
 */
export function MarkdownEditor({ node }: FilamentComponentProps) {
    const props = node.props

    if (props.isDisabled) {
        return (
            <FieldWrapper node={node} labelTag="div">
                <div
                    id={props.id}
                    role="group"
                    aria-labelledby={`${props.id}-label`}
                    tabIndex={props.maxHeight ? 0 : undefined}
                    className={classNames(
                        props.wrapperClass,
                        'fi-disabled fi-prose',
                    )}
                    style={
                        {
                            ...(props.minHeight
                                ? { '--min-height': props.minHeight }
                                : {}),
                            ...(props.maxHeight
                                ? { '--max-height': props.maxHeight }
                                : {}),
                        } as React.CSSProperties
                    }
                >
                    {props.disabledHtml ? (
                        <div
                            dangerouslySetInnerHTML={{
                                __html: props.disabledHtml,
                            }}
                        />
                    ) : (
                        <span className="fi-fo-markdown-editor-placeholder">
                            {props.placeholder}
                        </span>
                    )}
                </div>
            </FieldWrapper>
        )
    }

    return (
        <FieldWrapper node={node} labelTag="div">
            <InputWrapper node={node} className={props.wrapperClass}>
                <Suspense fallback={<Loading />}>
                    <MarkdownEditorContent node={node} />
                </Suspense>
            </InputWrapper>
        </FieldWrapper>
    )
}

/**
 * `CodeEditor`: CodeMirror 6 inside the input wrapper.
 */
export function CodeEditor({ node }: FilamentComponentProps) {
    return (
        <FieldWrapper node={node} labelTag="div">
            <InputWrapper node={node} className={node.props.wrapperClass}>
                <Suspense fallback={<Loading />}>
                    <CodeEditorContent node={node} />
                </Suspense>
            </InputWrapper>
        </FieldWrapper>
    )
}

export const editorComponents = {
    'filament-forms::components.rich-editor': RichEditor,
    'filament-forms::components.markdown-editor': MarkdownEditor,
    'filament-forms::components.code-editor': CodeEditor,
}
