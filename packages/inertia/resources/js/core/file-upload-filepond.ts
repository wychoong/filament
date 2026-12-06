// FilePond, its plugins and their options, loaded on demand for fields that use `filepond()` (a chunk of each bundle).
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
import FilePondPluginMediaPreview from '../../../../forms/resources/js/components/file-upload/filepond-plugin-media-preview.js'
import {
    readLatestFiles,
    type ServerFile,
    type UploadContext,
} from './file-upload.ts'
import { filePondLocales } from './file-upload-locales.ts'
import { hasAspectRatio, type ImageEditorConfig } from './image-editor.ts'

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

export type FilePondInstance = FilePond.FilePond

/**
 * Creates the FilePond flavour of the file upload field (`filepond()`) on its input, with the plugins and options of
 * the Blade file upload (`file-upload.js`): previews, validation of types and sizes, EXIF orientation, automatic crop
 * and resize, panel layouts and positions, locales. Its `process` step uploads to the page's upload endpoint and puts
 * the answered reference in the field's state; stored files are loaded from their URLs. The image editor is the
 * adapter's: `openEditor()` opens it (answering whether it did), `closeEditor()` is called when FilePond closes it.
 */
export function createFilePond({
    input,
    props,
    getContext,
    openEditor,
    closeEditor,
    onUploadError,
    describedBy,
}: {
    input: HTMLInputElement
    props: Record<string, any>
    getContext: () => UploadContext
    openEditor: (
        file: File,
        isForAspectRatio: boolean,
        getPond: () => FilePond.FilePond | null,
    ) => boolean
    closeEditor: () => void
    onUploadError: (message: string | null) => void
    describedBy?: string
}): FilePond.FilePond {
    const configuration = props.filePond ?? {}
    const editor: ImageEditorConfig | null = props.imageEditor ?? null
    const serverFiles: ServerFile[] = props.files ?? []
    // Which state key each FilePond item stands for: its server id (a stored path's key or an upload's key).
    const keysBySource = new Map<string, string>()
    let pond: FilePond.FilePond | null = null

    const initialFiles = Object.entries(getContext().files).map(
        ([key, value]) => {
            const serverFile = serverFiles.find(
                (candidate) =>
                    candidate.key === key || candidate.value === value,
            )
            const source = serverFile?.url ?? value

            keysBySource.set(source, key)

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
        },
    )

    const readFiles = () => readLatestFiles(getContext().readLatest())

    pond = FilePond.create(input, {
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
            open: (file: File) => openEditor(file, false, () => pond),
            onconfirm: () => {},
            oncancel: closeEditor,
            onclose: closeEditor,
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

            openEditor(item.file, true, () => pond)

            return false
        },
        allowMultiple: props.isMultiple,
        credits: false,
        disabled: props.isDisabled,
        files: initialFiles,
        imageCropAspectRatio: configuration.automaticallyCropImagesAspectRatio,
        imagePreviewHeight: configuration.imagePreviewHeight,
        imageResizeTargetHeight: configuration.automaticallyResizeImagesHeight,
        imageResizeTargetWidth: configuration.automaticallyResizeImagesWidth,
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
                    const response = await fetch(source, { cache: 'no-store' })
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

                onUploadError(null)

                getContext()
                    .upload(
                        file as File,
                        (fraction) => progress(true, fraction * 100, 100),
                        controller.signal,
                    )
                    .then((response) => {
                        keysBySource.set(key, key)
                        getContext().commit(
                            props.isMultiple
                                ? { ...readFiles(), [key]: response.reference }
                                : { [key]: response.reference },
                        )
                        load(key)
                    })
                    .catch((uploadFailure: Error) => {
                        onUploadError(uploadFailure.message)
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

                getContext().commit(rest)
                load()
            },
            remove: (source: string, load: () => void) => {
                const key = keysBySource.get(source)

                if (key) {
                    const { [key]: _removed, ...rest } = readFiles()

                    void getContext().deleteStoredFile(key)
                    getContext().commit(rest)
                }

                load()
            },
        },
        onreorderfiles: (items) => {
            const current = readFiles()
            const ordered: Record<string, string> = {}

            for (const item of items) {
                const key = keysBySource.get(
                    String(item.serverId ?? item.source),
                )

                if (key && key in current) {
                    ordered[key] = current[key]
                }
            }

            getContext().commit({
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

    const browser = pond.element?.querySelector('.filepond--browser')

    browser?.setAttribute('aria-labelledby', `${props.id}-label`)

    if (describedBy) {
        browser?.setAttribute('aria-describedby', describedBy)
    }

    return pond
}

/** The FilePond item an image being edited came from, so saving the edit replaces it. */
export function filePondItemId(
    pond: FilePond.FilePond | null,
    file: File,
): string | null {
    return pond?.getFiles().find((item) => item.file === file)?.id ?? null
}
