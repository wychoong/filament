// EasyMDE (CodeMirror 5) for the markdown editor field, loaded on demand (a chunk of each bundle). Filament's
// `markdown-editor.js` is imported as it is: it sets up CodeMirror and EasyMDE, and its toolbar configuration
// (`getToolbar()`) builds the toolbar from the field's buttons and translations, so the buttons and their labels are
// Filament's own.
import markdownEditorFormComponent from '../../../../../forms/resources/js/components/markdown-editor.js'
import { plainText } from '../text.ts'

/**
 * Creates EasyMDE on the textarea with Blade's options (heights, placeholder, no autosave or spell checker, preview
 * shortcuts off). Edits go to `onChange()`; `setValue()` applies a state changed elsewhere.
 */
export function createMarkdownEditor({
    textarea,
    props,
    value,
    onChange,
    onBlur,
}: {
    textarea: HTMLTextAreaElement
    props: Record<string, any>
    value: string | null
    onChange: (value: string) => void
    onBlur: () => void
}) {
    const configuration = markdownEditorFormComponent({
        canAttachFiles: false,
        label: plainText(props.label),
        maxHeight: props.maxHeight,
        minHeight: props.minHeight,
        placeholder: props.placeholder,
        state: value,
        toolbarButtons: props.toolbarButtons ?? [],
        translations: props.translations ?? {},
    } as any)

    const instance = new (window as any).EasyMDE({
        autoDownloadFontAwesome: false,
        autoRefresh: true,
        autoSave: false,
        element: textarea,
        initialValue: value ?? '',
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

    const label = plainText(props.label)

    if (label) {
        instance.codemirror.getInputField()?.setAttribute('aria-label', label)
    }

    instance.codemirror.setOption(
        'direction',
        document.documentElement?.dir ?? 'ltr',
    )
    instance.codemirror.on(
        'change',
        (_: unknown, change: { origin?: string }) => {
            if (change.origin !== 'setValue') {
                onChange(instance.value())
            }
        },
    )
    instance.codemirror.on('blur', () => onBlur())

    return {
        setValue: (next: string | null) => {
            if ((next ?? '') !== instance.value()) {
                instance.value(next ?? '')
            }
        },
        destroy: () => instance.toTextArea(),
    }
}
