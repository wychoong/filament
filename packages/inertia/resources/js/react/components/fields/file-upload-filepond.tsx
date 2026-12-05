import * as FilePond from 'filepond'
import FilePondPluginFileValidateSize from 'filepond-plugin-file-validate-size'
import FilePondPluginFileValidateType from 'filepond-plugin-file-validate-type'
import FilePondPluginImageCrop from 'filepond-plugin-image-crop'
import FilePondPluginImageEdit from 'filepond-plugin-image-edit'
import FilePondPluginImageExifOrientation from 'filepond-plugin-image-exif-orientation'
import FilePondPluginImagePreview from 'filepond-plugin-image-preview'
import FilePondPluginImageResize from 'filepond-plugin-image-resize'
import FilePondPluginImageTransform from 'filepond-plugin-image-transform'
import mime from 'mime'
import { useEffect, useRef, useState } from 'react'
import FilePondPluginMediaPreview from '../../../../../../forms/resources/js/components/file-upload/filepond-plugin-media-preview.js'
import { useFieldError } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames } from '../../utilities.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { type ServerFile, useUploadContext } from './file-upload.tsx'
import ImageEditor, {
    canOpenImageEditor,
    hasAspectRatio,
    type ImageEditorConfig,
} from './file-upload-editor.tsx'
import { filePondLocales } from './file-upload-locales.ts'

FilePond.registerPlugin(FilePondPluginFileValidateSize)
FilePond.registerPlugin(FilePondPluginFileValidateType)
FilePond.registerPlugin(FilePondPluginImageCrop)
FilePond.registerPlugin(FilePondPluginImageEdit)
FilePond.registerPlugin(FilePondPluginImageExifOrientation)
FilePond.registerPlugin(FilePondPluginImagePreview)
FilePond.registerPlugin(FilePondPluginImageResize)
FilePond.registerPlugin(FilePondPluginImageTransform)
FilePond.registerPlugin(FilePondPluginMediaPreview)

// As the Blade file upload does, for applications that configure FilePond globally.
;(window as unknown as { FilePond: typeof FilePond }).FilePond = FilePond

/**
 * The FilePond flavour of the file upload field (`filepond()`), with the plugins and options of the Blade file upload
 * (`file-upload.js`): previews, validation of types and sizes, EXIF orientation, automatic crop and resize, panel
 * layouts and positions, locales. Its `process` step uploads to the page's upload endpoint and puts the answered
 * reference in the field's state; stored files are loaded from their URLs.
 */
export default function FilePondUpload({ node }: FilamentComponentProps) {
    const props = node.props
    const configuration = props.filePond ?? {}
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const { files, commit, upload, deleteStoredFile, readLatest } =
        useUploadContext(node)
    const input = useRef<HTMLInputElement>(null)
    const pond = useRef<FilePond.FilePond | null>(null)
    const [uploadError, setUploadError] = useState<string | null>(null)
    const editor: ImageEditorConfig | null = props.imageEditor ?? null
    // The image open in Filament's Cropper.js editor, and the FilePond item it replaces when saved.
    const [editing, setEditing] = useState<{
        file: File
        fileId: string | null
        isForAspectRatio: boolean
    } | null>(null)

    const openEditor = (file: File, isForAspectRatio: boolean) => {
        if (
            !editor ||
            props.isDisabled ||
            !canOpenImageEditor(file, editor, Boolean(props.canEditSvgs))
        ) {
            return false
        }

        const fileId =
            pond.current?.getFiles().find((item) => item.file === file)?.id ??
            null

        setEditing({ file, fileId, isForAspectRatio })

        return true
    }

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

    // Which state key each FilePond item stands for: its server id (a stored path's key or an upload's key).
    const keysBySource = useRef(new Map<string, string>())
    const latestFiles = useRef(files)

    latestFiles.current = files

    const serverFiles: ServerFile[] = props.files ?? []

    useEffect(() => {
        if (!input.current) {
            return
        }

        const initialFiles = Object.entries(files).map(([key, value]) => {
            const serverFile = serverFiles.find(
                (candidate) =>
                    candidate.key === key || candidate.value === value,
            )
            const source = serverFile?.url ?? value

            keysBySource.current.set(source, key)

            return {
                source,
                options: {
                    type: 'local' as const,
                    file: serverFile?.url
                        ? undefined
                        : {
                              name: serverFile?.name ?? value,
                              size: serverFile?.size ?? 0,
                              type: serverFile?.type ?? '',
                          },
                },
            }
        })

        const readFiles = (): Record<string, string> => {
            const latest = readLatest()

            return latest && typeof latest === 'object'
                ? { ...(latest as Record<string, string>) }
                : {}
        }

        pond.current = FilePond.create(input.current, {
            ...(filePondLocales[configuration.locale] ?? filePondLocales.en),
            acceptedFileTypes: props.acceptedFileTypes ?? undefined,
            allowImageExifOrientation: configuration.shouldOrientImageFromExif,
            allowPaste: props.isPasteable && !props.isDisabled,
            allowRemove: props.isDeletable && !props.isDisabled,
            allowReorder: props.isReorderable && !props.isDisabled,
            allowImagePreview: props.isPreviewable,
            allowVideoPreview: props.isPreviewable,
            allowAudioPreview: props.isPreviewable,
            allowImageTransform: configuration.shouldTransformImage,
            allowImageEdit:
                Boolean(editor?.isExplicitlyEnabled) && !props.isDisabled,
            imageEditEditor: {
                open: (file: File) => openEditor(file, false),
                onconfirm: () => {},
                oncancel: () => setEditing(null),
                onclose: () => setEditing(null),
            },
            // An image without the aspect ratio the field asks for opens the editor instead of being added, as Blade's
            // `beforeAddFile` does.
            beforeAddFile: async (item: FilePond.FilePondFile) => {
                const ratio = editor?.automaticallyOpenForAspectRatio ?? null

                if (
                    !ratio ||
                    !(item.file instanceof File) ||
                    !item.file.type.startsWith('image/')
                ) {
                    return true
                }

                if (await hasAspectRatio(item.file, ratio)) {
                    return true
                }

                openEditor(item.file, true)

                return false
            },
            allowMultiple: props.isMultiple,
            credits: false,
            disabled: props.isDisabled,
            files: initialFiles,
            imageCropAspectRatio:
                configuration.automaticallyCropImagesAspectRatio,
            imagePreviewHeight: configuration.imagePreviewHeight,
            imageResizeTargetHeight:
                configuration.automaticallyResizeImagesHeight,
            imageResizeTargetWidth:
                configuration.automaticallyResizeImagesWidth,
            imageResizeMode: configuration.automaticallyResizeImagesMode,
            imageResizeUpscale:
                configuration.shouldAutomaticallyUpscaleImagesWhenResizing,
            imageTransformOutputStripImageHead: false,
            itemInsertLocation: configuration.shouldAppendFiles
                ? 'after'
                : 'before',
            ...(props.placeholder !== null &&
                props.placeholder !== undefined && {
                    labelIdle: props.placeholder,
                }),
            maxFiles: props.maxFiles ?? null,
            maxFileSize: configuration.maxSize,
            mediaPreviewHeight: configuration.imagePreviewHeight,
            minFileSize: configuration.minSize,
            ...(configuration.maxParallelUploads && {
                maxParallelUploads: configuration.maxParallelUploads,
            }),
            styleButtonProcessItemPosition: configuration.uploadButtonPosition,
            styleButtonRemoveItemPosition:
                configuration.removeUploadedFileButtonPosition,
            styleItemPanelAspectRatio: configuration.itemPanelAspectRatio,
            styleLoadIndicatorPosition: configuration.loadingIndicatorPosition,
            stylePanelAspectRatio: configuration.panelAspectRatio,
            stylePanelLayout: configuration.panelLayout,
            styleProgressIndicatorPosition:
                configuration.uploadProgressIndicatorPosition,
            server: {
                load: async (
                    source: string,
                    load: (file: Blob) => void,
                    error: (message: string) => void,
                ) => {
                    try {
                        const response = await fetch(source, {
                            cache: 'no-store',
                        })
                        const blob = await response.blob()
                        const serverFile = serverFiles.find(
                            (candidate) => candidate.url === source,
                        )

                        ;(blob as Blob & { name?: string }).name =
                            serverFile?.name ?? source.split('/').pop()

                        load(blob)
                    } catch {
                        error('')
                    }
                },
                process: (
                    _fieldName,
                    file,
                    _metadata,
                    load,
                    error,
                    progress,
                    abort,
                ) => {
                    const controller = new AbortController()
                    const key =
                        window.crypto?.randomUUID?.() ??
                        `${Date.now()}-${Math.random()}`

                    setUploadError(null)

                    upload(
                        file as File,
                        (fraction) => progress(true, fraction * 100, 100),
                        controller.signal,
                    )
                        .then((response) => {
                            keysBySource.current.set(key, key)
                            commit(
                                props.isMultiple
                                    ? {
                                          ...readFiles(),
                                          [key]: response.reference,
                                      }
                                    : { [key]: response.reference },
                            )
                            load(key)
                        })
                        .catch((uploadFailure: Error) => {
                            setUploadError(uploadFailure.message)
                            error(uploadFailure.message)
                        })

                    return {
                        abort: () => {
                            controller.abort()
                            abort()
                        },
                    }
                },
                revert: (uniqueFileId: string, load: () => void) => {
                    const { [uniqueFileId]: _removed, ...rest } = readFiles()

                    commit(rest)
                    load()
                },
                remove: (source: string, load: () => void) => {
                    const key = keysBySource.current.get(source)

                    if (key) {
                        const { [key]: _removed, ...rest } = readFiles()

                        void deleteStoredFile(key)
                        commit(rest)
                    }

                    load()
                },
            },
            onreorderfiles: (items) => {
                const current = readFiles()
                const ordered: Record<string, string> = {}

                for (const item of items) {
                    const key = keysBySource.current.get(
                        String(item.serverId ?? item.source),
                    )

                    if (key && key in current) {
                        ordered[key] = current[key]
                    }
                }

                commit({
                    ...ordered,
                    ...Object.fromEntries(
                        Object.entries(current).filter(
                            ([key]) => !(key in ordered),
                        ),
                    ),
                })
            },
            fileValidateTypeDetectType: (source: File, detectedType: string) =>
                new Promise((resolve, reject) => {
                    const extension =
                        source.name.split('.').pop()?.toLowerCase() ?? ''
                    const mimeType =
                        configuration.mimeTypeMap?.[extension] ||
                        detectedType ||
                        mime.getType(extension)

                    mimeType ? resolve(mimeType) : reject()
                }),
        } as FilePond.FilePondOptions)

        const browser =
            pond.current.element?.querySelector('.filepond--browser')

        browser?.setAttribute('aria-labelledby', `${props.id}-label`)

        if (accessibilityAttributes['aria-describedby']) {
            browser?.setAttribute(
                'aria-describedby',
                accessibilityAttributes['aria-describedby'],
            )
        }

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
