// TipTap for the rich editor field, loaded on demand (a chunk of each bundle), with Filament's own extensions
// (`rich-editor/extensions.js`, imported as it is and configured with the field's options). The toolbar is the field's
// tools as data; each button runs the JavaScript its PHP tool defines (`jsHandler()`, such as
// `$getEditor()?.chain().focus().toggleBold().run()`) against this editor, and is active when its key (or
// `activeJsExpression()`) is active, as Blade binds them.
import { Editor } from '@tiptap/core'
import getExtensions from '../../../../../forms/resources/js/components/rich-editor/extensions.js'
import { plainText } from '../text.ts'

export type RichEditorTool = {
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

/**
 * Creates the TipTap editor in its element once Filament's extensions are loaded (answering `null` when `isCancelled()`
 * by then). The state is the TipTap document; edits go to `onUpdate()`, and every transaction to `onTransaction()`
 * (for the toolbar's active states).
 */
export async function createRichEditor({
    element,
    props,
    componentKey,
    statePath,
    accessibility,
    state,
    onUpdate,
    onTransaction,
    onBlur,
    isCancelled,
}: {
    element: HTMLElement
    props: Record<string, any>
    componentKey: string | null
    statePath: string | null
    accessibility: Record<string, string | undefined>
    state: unknown
    onUpdate: (document: Record<string, unknown>) => void
    onTransaction: () => void
    onBlur: () => void
    isCancelled: () => boolean
}): Promise<Editor | null> {
    const extensions = await getExtensions({
        acceptedFileTypes: null,
        canAttachFiles: false,
        customExtensionUrls: [],
        hasResizableImages: Boolean(props.hasResizableImages),
        key: componentKey,
        linkProtocols: props.linkProtocols ?? [],
        mentions: [],
        mergeTags: {},
        placeholder: props.placeholder,
        statePath,
        textColors: props.textColors ?? {},
    } as any)

    if (isCancelled()) {
        return null
    }

    return new Editor({
        element,
        extensions,
        content:
            state && typeof state === 'object'
                ? (state as Record<string, unknown>)
                : ((state as string | null) ?? emptyDocument),
        editable: !props.isDisabled,
        editorProps: {
            attributes: Object.fromEntries(
                Object.entries({
                    'aria-label': plainText(props.label) || null,
                    ...accessibility,
                }).filter(([, value]) => value),
            ) as Record<string, string>,
        },
        onUpdate: ({ editor }) => onUpdate(editor.getJSON()),
        onTransaction: () => onTransaction(),
        onBlur: () => onBlur(),
    })
}

/** Replaces the document with a state changed elsewhere (a server refresh, a reset), without an update event. */
export function applyRichEditorState(
    editor: Editor | null,
    state: unknown,
): void {
    if (!editor || !state || typeof state !== 'object') {
        return
    }

    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(state)) {
        editor.commands.setContent(state as Record<string, unknown>, {
            emitUpdate: false,
        })
    }
}

/** Whether a tool is active, as Blade binds it: its `activeJsExpression()`, or its key and options. */
export function isRichToolActive(
    editor: Editor | null,
    tool: RichEditorTool,
): boolean {
    if (!editor) {
        return false
    }

    try {
        return tool.activeJsExpression
            ? Boolean(
                  new Function(
                      '$getEditor',
                      'editorUpdatedAt',
                      `return (${tool.activeJsExpression})`,
                  )(() => editor, true),
              )
            : editor.isActive(tool.activeKey, tool.activeOptions)
    } catch {
        return false
    }
}

/**
 * Runs a tool's `jsHandler()` against the editor. Tools that open an action (`mountToolAction`) log a warning, as
 * neither front end supports them yet.
 */
export function runRichTool(
    editor: Editor | null,
    tool: RichEditorTool,
    element: HTMLElement,
    frontEndName: string,
): void {
    if (!tool.jsHandler) {
        return
    }

    const mountToolAction = () =>
        console.warn(
            `The rich editor tool [${tool.name}] opens an action, which the ${frontEndName} front end does not support yet.`,
        )

    new Function(
        '$getEditor',
        'mountToolAction',
        'editorSelection',
        '$el',
        tool.jsHandler,
    )(() => editor, mountToolAction, editor?.state.selection.toJSON(), element)
}
