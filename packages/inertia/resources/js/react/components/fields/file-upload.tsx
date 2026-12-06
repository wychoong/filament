import {
    FileInput,
    FileInputDropzone,
    FileInputTrigger,
} from '@ui-sdk/react/file-input'
import {
    lazy,
    Suspense,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react'
import { formatFileSize } from '../../../core/fields.ts'
import {
    createDefaultFileUpload,
    filePondOnlyOptionsWarning,
    filesFromState,
    loadUploadLabels,
    uploadActionIdentity,
    uploadEntryDetails,
    uploadFile,
    type UploadContext,
} from '../../../core/file-upload.ts'
import { SortableItem, SortableList, withoutRole } from '../../sortable.tsx'
import {
    useFieldError,
    useFieldState,
    useModalLevel,
    usePage,
} from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, isFilled, plainText } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

export type { ServerFile, UploadResponse } from '../../../core/file-upload.ts'
export { uploadFile } from '../../../core/file-upload.ts'

// FilePond, its plugins and Cropper are loaded on demand, for fields that use `filepond()`.
const FilePondUpload = lazy(() => import('./file-upload-filepond.tsx'))

// The image editor (UI SDK's cropper, or Cropper.js for FilePond), loaded when an image is first edited.
const loadImageEditorModule = () => import('../../../core/image-editor.ts')
const ImageEditor = lazy(() => import('./file-upload-editor.tsx'))

/**
 * "Browse" and "Remove" in the field's locale, from the FilePond locale strings Filament ships (loaded on demand).
 */
function useFileUploadLabels(locale: string | undefined) {
    const [labels, setLabels] = useState<{
        browse: string
        remove: string
    } | null>(null)

    useEffect(() => {
        let isCancelled = false

        void loadUploadLabels(locale).then((loaded) => {
            if (!isCancelled) {
                setLabels(loaded)
            }
        })

        return () => {
            isCancelled = true
        }
    }, [locale])

    return labels
}

/**
 * The file upload field: the default interface (built on UI SDK's file input), or FilePond with `filepond()` on
 * `Filament\Inertia\Forms\Components\FileUpload`. Both upload each file when it is chosen to the page's upload
 * endpoint, and the field's state holds only the references it answers with; saving the form stores the files.
 */
export function FileUpload({ node }: FilamentComponentProps) {
    if (node.props.isFilePond) {
        return (
            <Suspense
                fallback={
                    <FieldWrapper node={node} labelTag="div">
                        {null}
                    </FieldWrapper>
                }
            >
                <FilePondUpload node={node} />
            </Suspense>
        )
    }

    return <DefaultFileUpload node={node} />
}

/**
 * Hooks shared by both interfaces: the field's state as an ordered map of keys to stored paths or upload references,
 * and the request the upload sends.
 */
export function useUploadContext(
    node: FilamentComponentProps['node'],
): UploadContext {
    const { store, callComponentMethod } = usePage()
    const nestingIndex = useModalLevel()
    const [state, setState] = useFieldState<
        Record<string, string> | string[] | string | null
    >(node.statePath)
    const live = useLiveUpdates(node)

    const files = filesFromState(state)

    const getPageState = () => {
        const { mountedActions: _mountedActions, ...pageState } =
            store.getState()

        return pageState
    }

    const getAction = () =>
        uploadActionIdentity(
            (store.get('mountedActions') ?? []) as Array<Record<string, any>>,
            nestingIndex,
        )

    const commit = (next: Record<string, string>) => {
        const previous = state
        setState(next)
        live.onChange(previous)
        live.onBlur()
    }

    const upload = (
        file: File,
        onProgress?: (fraction: number) => void,
        signal?: AbortSignal,
    ) =>
        uploadFile({
            file,
            componentKey: node.key ?? '',
            state: getPageState(),
            action: getAction(),
            onProgress,
            signal,
        })

    const deleteStoredFile = (fileKey: string) =>
        callComponentMethod(
            node.key ?? '',
            'deleteUploadedFile',
            { fileKey },
            nestingIndex,
        ).catch(() => {})

    return {
        files,
        commit,
        upload,
        deleteStoredFile,
        readLatest: () => store.get(node.statePath ?? ''),
    }
}

function DefaultFileUpload({ node }: FilamentComponentProps) {
    const props = node.props
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const context = useUploadContext(node)
    const optionsRef = useRef({ props, context })
    optionsRef.current = { props, context }
    const [upload] = useState(() =>
        createDefaultFileUpload(
            () => optionsRef.current,
            loadImageEditorModule,
        ),
    )
    const { rejections, editing } = useSyncExternalStore(
        upload.subscribe,
        upload.getState,
    )
    const isDisabled = Boolean(props.isDisabled)
    const localeLabels = useFileUploadLabels(props.locale)
    const editor = props.imageEditor ?? null

    useEffect(() => {
        const warning = filePondOnlyOptionsWarning(
            node.statePath,
            props.filePondOnlyOptions ?? [],
        )

        if (warning) {
            console.warn(warning)
        }
    }, [])

    const files = context.files
    const entries = upload.entries()
    const addFiles = upload.addFiles
    const remove = upload.remove
    const edit = upload.edit
    const reorder = upload.reorder
    const isReorderingFiles = upload.isReorderingFiles()
    const canAddMore = upload.canAddMore()

    return (
        <FieldWrapper node={node} labelTag="div">
            <div
                id={props.id}
                role="group"
                aria-labelledby={`${props.id}-label`}
                className={classNames('fi-fo-file-upload', {
                    'fi-fo-file-upload-avatar': props.isAvatar,
                    [`fi-align-${props.alignment}`]: Boolean(props.alignment),
                })}
            >
                <div className="fi-fo-file-upload-input-ctn">
                    <FileInput
                        multiple={Boolean(props.isMultiple)}
                        accept={props.acceptedFileTypes ?? undefined}
                        disabled={isDisabled || !canAddMore}
                        value={[]}
                        onValueChange={(value: File[]) => {
                            if (value.length) {
                                void addFiles(value)
                            }
                        }}
                        onReject={(rejected: Array<{ file: File }>) =>
                            upload.setRejections(
                                rejected.map(
                                    (rejection) => rejection.file.name,
                                ),
                            )
                        }
                    >
                        {/* The avatar layout's round panel shows the image once there is one, as FilePond's circle does. */}
                        {!(props.isAvatar && entries.length > 0) && (
                            <FileInputDropzone
                                className={(dropzone: {
                                    dragging: boolean
                                    dragReject: boolean
                                }) =>
                                    classNames('fi-fo-file-upload-dropzone', {
                                        'fi-dragging': dropzone.dragging,
                                        'fi-invalid':
                                            dropzone.dragReject ||
                                            Boolean(error),
                                        'fi-disabled': isDisabled,
                                    })
                                }
                                pasteTarget={
                                    props.isPasteable && !isDisabled
                                        ? 'document'
                                        : undefined
                                }
                            >
                                <Icon
                                    icon={props.icons?.upload}
                                    className="fi-fo-file-upload-dropzone-icon"
                                />
                                <span className="fi-fo-file-upload-dropzone-label">
                                    {isFilled(props.placeholder)
                                        ? plainText(props.placeholder)
                                        : null}
                                </span>
                                {!isDisabled && (
                                    <FileInputTrigger
                                        {...accessibilityAttributes}
                                        aria-labelledby={`${props.id}-label`}
                                        className="fi-link fi-size-sm fi-fo-file-upload-trigger"
                                    >
                                        <span className="fi-link-label">
                                            {props.labels?.browse ??
                                                localeLabels?.browse ??
                                                'Browse'}
                                        </span>
                                    </FileInputTrigger>
                                )}
                            </FileInputDropzone>
                        )}
                    </FileInput>

                    {entries.length > 0 && (
                        <ul className="fi-fo-file-upload-items">
                            <SortableList
                                ids={entries.map((entry) => entry.key)}
                                isEnabled={isReorderingFiles}
                                getLabel={(key) =>
                                    entries.find((entry) => entry.key === key)
                                        ?.name ?? key
                                }
                                onReorder={reorder}
                            >
                                {entries.map((entry) => (
                                    <SortableItem
                                        key={entry.key}
                                        id={entry.key}
                                        isDisabled={!(entry.key in files)}
                                    >
                                        {(sortable) => (
                                            <li
                                                ref={(element) => {
                                                    sortable.itemRef(element)
                                                    sortable.handleRef(element)
                                                }}
                                                className={classNames(
                                                    'fi-fo-file-upload-item',
                                                    {
                                                        'fi-uploading':
                                                            entry.progress !==
                                                            null,
                                                        'fi-invalid': Boolean(
                                                            entry.error,
                                                        ),
                                                        'fi-sortable-ghost':
                                                            sortable.isDragging,
                                                    },
                                                )}
                                                {...withoutRole(
                                                    sortable.handleAttributes,
                                                )}
                                            >
                                                {props.isPreviewable &&
                                                entry.url &&
                                                (entry.type ?? '').startsWith(
                                                    'image/',
                                                ) ? (
                                                    <img
                                                        src={entry.url}
                                                        alt=""
                                                        className="fi-fo-file-upload-item-preview"
                                                    />
                                                ) : (
                                                    <Icon
                                                        icon={props.icons?.file}
                                                        className="fi-fo-file-upload-item-icon"
                                                    />
                                                )}

                                                <div className="fi-fo-file-upload-item-info">
                                                    <span className="fi-fo-file-upload-item-name">
                                                        {entry.name}
                                                    </span>
                                                    <span className="fi-fo-file-upload-item-details">
                                                        {uploadEntryDetails(
                                                            entry,
                                                            props.uploadingMessage,
                                                            formatFileSize,
                                                        )}
                                                    </span>
                                                    {entry.progress !==
                                                        null && (
                                                        <div
                                                            className="fi-fo-file-upload-item-progress"
                                                            role="progressbar"
                                                            aria-valuemin={0}
                                                            aria-valuemax={100}
                                                            aria-valuenow={Math.round(
                                                                entry.progress *
                                                                    100,
                                                            )}
                                                        >
                                                            <div
                                                                style={{
                                                                    width: `${Math.round(entry.progress * 100)}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="fi-fo-file-upload-item-actions">
                                                    {props.isOpenable &&
                                                        (entry.openableUrl ??
                                                            entry.url) && (
                                                            <a
                                                                href={
                                                                    entry.openableUrl ??
                                                                    entry.url ??
                                                                    undefined
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                title={
                                                                    props.labels
                                                                        ?.open
                                                                }
                                                                aria-label={
                                                                    props.labels
                                                                        ?.open
                                                                }
                                                                className="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                                            >
                                                                <Icon
                                                                    icon={
                                                                        props
                                                                            .icons
                                                                            ?.open
                                                                    }
                                                                    size="sm"
                                                                />
                                                            </a>
                                                        )}
                                                    {props.isDownloadable &&
                                                        (entry.downloadableUrl ??
                                                            entry.url) && (
                                                            <a
                                                                href={
                                                                    entry.downloadableUrl ??
                                                                    entry.url ??
                                                                    undefined
                                                                }
                                                                download={
                                                                    entry.name
                                                                }
                                                                title={
                                                                    props.labels
                                                                        ?.download
                                                                }
                                                                aria-label={
                                                                    props.labels
                                                                        ?.download
                                                                }
                                                                className="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                                            >
                                                                <Icon
                                                                    icon={
                                                                        props
                                                                            .icons
                                                                            ?.download
                                                                    }
                                                                    size="sm"
                                                                />
                                                            </a>
                                                        )}
                                                    {editor?.isExplicitlyEnabled &&
                                                        !isDisabled &&
                                                        entry.progress ===
                                                            null &&
                                                        !entry.error &&
                                                        (
                                                            entry.type ?? ''
                                                        ).startsWith(
                                                            'image/',
                                                        ) && (
                                                            <button
                                                                type="button"
                                                                title={
                                                                    editor.editLabel
                                                                }
                                                                aria-label={`${editor.editLabel}: ${entry.name}`}
                                                                className="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                                                onClick={() =>
                                                                    void edit(
                                                                        entry,
                                                                    )
                                                                }
                                                            >
                                                                <Icon
                                                                    icon={
                                                                        props
                                                                            .icons
                                                                            ?.edit
                                                                    }
                                                                    size="sm"
                                                                />
                                                            </button>
                                                        )}
                                                    {props.isDeletable &&
                                                        !isDisabled && (
                                                            <button
                                                                type="button"
                                                                title={
                                                                    props.labels
                                                                        ?.remove ??
                                                                    localeLabels?.remove ??
                                                                    'Remove'
                                                                }
                                                                aria-label={`${props.labels?.remove ?? localeLabels?.remove ?? 'Remove'}: ${entry.name}`}
                                                                className="fi-icon-btn fi-size-sm fi-color fi-color-danger"
                                                                onClick={() =>
                                                                    remove(
                                                                        entry,
                                                                    )
                                                                }
                                                            >
                                                                <Icon
                                                                    icon={
                                                                        props
                                                                            .icons
                                                                            ?.remove
                                                                    }
                                                                    size="sm"
                                                                />
                                                            </button>
                                                        )}
                                                </div>
                                            </li>
                                        )}
                                    </SortableItem>
                                ))}
                            </SortableList>
                        </ul>
                    )}
                </div>

                {rejections.length > 0 && (
                    <p role="alert" className="fi-fo-file-upload-error-message">
                        {rejections.join(', ')}
                    </p>
                )}

                {editing && editor && (
                    <Suspense fallback={null}>
                        <ImageEditor
                            file={editing.file}
                            engine="ui-sdk"
                            config={editor}
                            aspectRatios={props.imageEditorAspectRatios ?? {}}
                            hasCircleCropper={Boolean(props.hasCircleCropper)}
                            isAvatar={Boolean(props.isAvatar)}
                            viewportWidth={
                                props.imageEditorViewportWidth ?? null
                            }
                            viewportHeight={
                                props.imageEditorViewportHeight ?? null
                            }
                            mode={props.imageEditorMode ?? 1}
                            emptyFillColor={
                                props.imageEditorEmptyFillColor ?? null
                            }
                            labels={{
                                save: props.labels?.save,
                                cancel: props.labels?.cancel,
                                reset: props.labels?.reset,
                            }}
                            onSave={upload.saveEdited}
                            onCancel={upload.cancelEditing}
                        />
                    </Suspense>
                )}
            </div>
        </FieldWrapper>
    )
}

export const fileUploadComponents = {
    'filament-forms::components.file-upload': FileUpload,
}
