import { useEffect, useRef, useState } from 'react'
import {
    createFilePond,
    filePondItemId,
    type FilePondInstance,
} from '../../../core/file-upload-filepond.ts'
import {
    canOpenImageEditor,
    type ImageEditorConfig,
} from '../../../core/image-editor.ts'
import { useFieldError } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames } from '../../utilities.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useUploadContext } from './file-upload.tsx'
import ImageEditor from './file-upload-editor.tsx'

/**
 * The FilePond flavour of the file upload field (`filepond()`): FilePond is created on the input by the shared core
 * (`createFilePond()`, with the Blade file upload's plugins and options), and Filament's Cropper.js editor opens for
 * an image FilePond edits or one without the required aspect ratio.
 */
export default function FilePondUpload({ node }: FilamentComponentProps) {
    const props = node.props
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const context = useUploadContext(node)
    const contextRef = useRef(context)
    contextRef.current = context
    const input = useRef<HTMLInputElement>(null)
    const pond = useRef<FilePondInstance | null>(null)
    const [uploadError, setUploadError] = useState<string | null>(null)
    const editor: ImageEditorConfig | null = props.imageEditor ?? null
    // The image open in Filament's Cropper.js editor, and the FilePond item it replaces when saved.
    const [editing, setEditing] = useState<{
        file: File
        fileId: string | null
        isForAspectRatio: boolean
    } | null>(null)

    const closeEditor = () => {
        if (editing?.isForAspectRatio && editing.fileId) {
            pond.current?.removeFile(editing.fileId, { revert: true })
        }

        setEditing(null)
    }

    const saveEditor = (file: File) => {
        if (editing?.fileId) {
            pond.current?.removeFile(editing.fileId, { revert: true })
        }

        setEditing(null)
        void pond.current?.addFile(file)
    }

    useEffect(() => {
        if (!input.current) {
            return
        }

        pond.current = createFilePond({
            input: input.current,
            props,
            getContext: () => contextRef.current,
            openEditor: (file, isForAspectRatio, getPond) => {
                if (
                    !editor ||
                    props.isDisabled ||
                    !canOpenImageEditor(
                        file,
                        editor,
                        Boolean(props.canEditSvgs),
                    )
                ) {
                    return false
                }

                setEditing({
                    file,
                    fileId: filePondItemId(getPond(), file),
                    isForAspectRatio,
                })

                return true
            },
            closeEditor: () => setEditing(null),
            onUploadError: setUploadError,
            describedBy: accessibilityAttributes['aria-describedby'],
        })

        return () => {
            pond.current?.destroy()
            pond.current = null
        }
    }, [props.isDisabled, props.isMultiple])

    return (
        <FieldWrapper node={node} labelTag="div">
            <div
                id={props.id}
                role="group"
                aria-labelledby={`${props.id}-label`}
                className={classNames('fi-fo-file-upload', {
                    'fi-fo-file-upload-avatar': props.isAvatar,
                    [`fi-align-${props.alignment}`]: Boolean(props.alignment),
                    'fi-invalid': Boolean(error),
                })}
            >
                <div className="fi-fo-file-upload-input-ctn">
                    <input
                        ref={input}
                        type="file"
                        disabled={props.isDisabled}
                        multiple={props.isMultiple}
                    />
                </div>

                {uploadError && (
                    <p role="alert" className="fi-fo-file-upload-error-message">
                        {uploadError}
                    </p>
                )}

                {editing && editor && (
                    <ImageEditor
                        file={editing.file}
                        engine="cropper"
                        config={editor}
                        aspectRatios={props.imageEditorAspectRatios ?? {}}
                        hasCircleCropper={Boolean(props.hasCircleCropper)}
                        isAvatar={Boolean(props.isAvatar)}
                        viewportWidth={props.imageEditorViewportWidth ?? null}
                        viewportHeight={props.imageEditorViewportHeight ?? null}
                        mode={props.imageEditorMode ?? 1}
                        emptyFillColor={props.imageEditorEmptyFillColor ?? null}
                        labels={{
                            save: props.labels?.save,
                            cancel: props.labels?.cancel,
                            reset: props.labels?.reset,
                        }}
                        onSave={saveEditor}
                        onCancel={closeEditor}
                    />
                )}
            </div>
        </FieldWrapper>
    )
}
