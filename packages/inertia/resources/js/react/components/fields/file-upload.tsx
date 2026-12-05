import {
    FileInput,
    FileInputDropzone,
    FileInputTrigger,
} from '@ui-sdk/react/file-input'
import { lazy, Suspense, useEffect, useRef, useState, type DragEvent } from 'react'
import { readCookie } from '../../../core/http.ts'
import {
    acceptsFile,
    formatFileSize,
    moveItem,
} from '../../../core/fields.ts'
import { useFieldError, useFieldState, useModalLevel, usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, isFilled, plainText } from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { FieldWrapper, useAccessibilityAttributes } from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

// FilePond, its plugins and Cropper are loaded on demand, for fields that use `filepond()`.
const FilePondUpload = lazy(() => import('./file-upload-filepond.tsx'))

export type ServerFile = {
    key: string
    value: string | null
    name: string | null
    size: number | null
    type: string | null
    url: string | null
    openableUrl?: string | null
    downloadableUrl?: string | null
    isTemporary: boolean
    isMissing?: boolean
}

export type UploadResponse = {
    reference: string
    name: string
    size: number
    type: string | null
}

/** Previews of files uploaded in this browser session, by reference, kept across server responses. */
const previews = new Map<string, string>()

/**
 * Uploads a file to the page's upload endpoint (multipart, with the field's key and the form state, as the component
 * endpoint receives them), reporting progress. Answers the file's reference, or the field's validation errors.
 */
export function uploadFile({
    file,
    componentKey,
    state,
    action,
    onProgress,
    signal,
}: {
    file: File
    componentKey: string
    state: Record<string, unknown>
    action?: Record<string, unknown> | null
    onProgress?: (fraction: number) => void
    signal?: AbortSignal
}): Promise<UploadResponse> {
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest()
        const body = new FormData()

        body.append('file', file)
        body.append('_component', componentKey)
        body.append('_state', JSON.stringify(state))

        if (action) {
            body.append('_action', JSON.stringify(action))
        }

        request.open('POST', window.location.href)
        request.setRequestHeader('Accept', 'application/json')
        request.setRequestHeader('X-Filament-Endpoint', 'upload')
        request.setRequestHeader('X-Requested-With', 'XMLHttpRequest')

        const xsrfToken = readCookie('XSRF-TOKEN')

        if (xsrfToken) {
            request.setRequestHeader('X-XSRF-TOKEN', xsrfToken)
        }

        request.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
                onProgress?.(event.loaded / event.total)
            }
        })

        request.addEventListener('load', () => {
            let response: any = null

            try {
                response = JSON.parse(request.responseText)
            } catch {
                // Not JSON: an error page.
            }

            if (request.status >= 200 && request.status < 300 && response?.reference) {
                resolve(response as UploadResponse)

                return
            }

            const errors = response?.errors as Record<string, string[]> | undefined
            const message = errors ? Object.values(errors)[0]?.[0] : null

            reject(new Error(message ?? `The upload failed (${request.status}).`))
        })

        request.addEventListener('error', () => reject(new Error('The upload failed.')))
        signal?.addEventListener('abort', () => request.abort())
        request.send(body)
    })
}

/**
 * The file upload field: the default interface (built on UI SDK's file input), or FilePond with `filepond()` on
 * `Filament\Inertia\Forms\Components\FileUpload`. Both upload each file when it is chosen to the page's upload
 * endpoint, and the field's state holds only the references it answers with; saving the form stores the files.
 */
export function FileUpload({ node }: FilamentComponentProps) {
    if (node.props.isFilePond) {
        return (
            <Suspense fallback={<FieldWrapper node={node} labelTag="div">{null}</FieldWrapper>}>
                <FilePondUpload node={node} />
            </Suspense>
        )
    }

    return <DefaultFileUpload node={node} />
}

type Entry = {
    key: string
    name: string
    size: number | null
    type: string | null
    url: string | null
    openableUrl?: string | null
    downloadableUrl?: string | null
    progress: number | null
    error: string | null
}

function generateKey(): string {
    return window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/**
 * Hooks shared by both interfaces: the field's state as an ordered map of keys to stored paths or upload references,
 * and the request the upload sends.
 */
export function useUploadContext(node: FilamentComponentProps['node']) {
    const { store, callComponentMethod } = usePage()
    const nestingIndex = useModalLevel()
    const [state, setState] = useFieldState<Record<string, string> | string[] | string | null>(
        node.statePath,
    )
    const live = useLiveUpdates(node)

    const files: Record<string, string> =
        state && typeof state === 'object'
            ? Object.fromEntries(Object.entries(state).filter(([, value]) => typeof value === 'string'))
            : typeof state === 'string' && state !== ''
              ? { [generateKey()]: state }
              : {}

    const getPageState = () => {
        const { mountedActions: _mountedActions, ...pageState } = store.getState()

        return pageState
    }

    const getAction = () => {
        if (nestingIndex === null) {
            return null
        }

        const stack = (store.get('mountedActions') ?? []) as Array<Record<string, any>>
        const level = Math.min(nestingIndex, stack.length - 1)

        if (level < 0) {
            return null
        }

        const toLevel = (entry: Record<string, any>) => ({
            name: entry.name,
            context: entry.context ?? {},
            arguments: entry.arguments ?? {},
            data: entry.data ?? {},
        })

        return { ...toLevel(stack[level]), parents: stack.slice(0, level).map(toLevel) }
    }

    const commit = (next: Record<string, string>) => {
        const previous = state
        setState(next)
        live.onChange(previous)
        live.onBlur()
    }

    const upload = (file: File, onProgress?: (fraction: number) => void, signal?: AbortSignal) =>
        uploadFile({
            file,
            componentKey: node.key ?? '',
            state: getPageState(),
            action: getAction(),
            onProgress,
            signal,
        })

    const deleteStoredFile = (fileKey: string) =>
        callComponentMethod(node.key ?? '', 'deleteUploadedFile', { fileKey }, nestingIndex).catch(() => {})

    return { files, commit, upload, deleteStoredFile, readLatest: () => store.get(node.statePath ?? '') }
}

function DefaultFileUpload({ node }: FilamentComponentProps) {
    const props = node.props
    const error = useFieldError(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const { files, commit, upload, deleteStoredFile, readLatest } = useUploadContext(node)
    const [uploads, setUploads] = useState<Record<string, Entry>>({})
    const [rejections, setRejections] = useState<string[]>([])
    const dragged = useRef<string | null>(null)
    const serverFiles: ServerFile[] = props.files ?? []
    const isDisabled = Boolean(props.isDisabled)

    useEffect(() => {
        const options: string[] = props.filePondOnlyOptions ?? []

        if (options.length > 0) {
            console.warn(
                `The file upload field [${node.statePath}] uses options that only FilePond supports, which the default upload interface ignores: ${options.join(', ')}. Use \`Filament\\Inertia\\Forms\\Components\\FileUpload::make()->filepond()\` to keep them.`,
            )
        }
    }, [])

    // The entries to show, in the state's order: stored and uploaded files, and files still uploading.
    const entries: Entry[] = [
        ...Object.entries(files).map(([key, value]) => {
            const serverFile = serverFiles.find((candidate) => candidate.key === key || candidate.value === value)
            const local = uploads[key]

            return {
                key,
                name: local?.name ?? serverFile?.name ?? value.split('/').pop() ?? value,
                size: local?.size ?? serverFile?.size ?? null,
                type: local?.type ?? serverFile?.type ?? null,
                url: previews.get(value) ?? serverFile?.url ?? null,
                openableUrl: serverFile?.openableUrl ?? null,
                downloadableUrl: serverFile?.downloadableUrl ?? null,
                progress: null,
                error: null,
            }
        }),
        ...Object.values(uploads).filter((entry) => !(entry.key in files)),
    ]

    const maxFiles: number | null = props.isMultiple ? (props.maxFiles ?? null) : 1
    const maxSize = props.maxSize ? props.maxSize * 1024 : undefined
    const minSize = props.minSize ? props.minSize * 1024 : undefined

    const addFiles = (chosen: File[]) => {
        const nextRejections: string[] = []
        let remaining = maxFiles === null ? Infinity : maxFiles - (props.isMultiple ? entries.length : 0)

        for (const file of chosen) {
            if (!acceptsFile(file, props.acceptedFileTypes ?? null)) {
                nextRejections.push(file.name)

                continue
            }

            if ((maxSize && file.size > maxSize) || (minSize && file.size < minSize)) {
                nextRejections.push(file.name)

                continue
            }

            if (remaining <= 0) {
                if (props.labels?.maxFiles) {
                    nextRejections.push(props.labels.maxFiles)
                }

                break
            }

            remaining--

            const key = generateKey()
            const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null

            setUploads((current) => ({
                ...current,
                [key]: { key, name: file.name, size: file.size, type: file.type, url: previewUrl, progress: 0, error: null },
            }))

            upload(file, (fraction) =>
                setUploads((current) =>
                    current[key] ? { ...current, [key]: { ...current[key], progress: fraction } } : current,
                ),
            )
                .then((response) => {
                    if (previewUrl) {
                        previews.set(response.reference, previewUrl)
                    }

                    const latest = readLatest()
                    const latestFiles: Record<string, string> =
                        latest && typeof latest === 'object' ? { ...(latest as Record<string, string>) } : {}

                    commit(props.isMultiple ? { ...latestFiles, [key]: response.reference } : { [key]: response.reference })

                    setUploads((current) =>
                        current[key] ? { ...current, [key]: { ...current[key], progress: null } } : current,
                    )
                })
                .catch((uploadError: Error) =>
                    setUploads((current) =>
                        current[key]
                            ? { ...current, [key]: { ...current[key], progress: null, error: uploadError.message } }
                            : current,
                    ),
                )
        }

        setRejections(nextRejections)
    }

    const remove = (entry: Entry) => {
        setUploads((current) => {
            const { [entry.key]: _removed, ...rest } = current

            return rest
        })

        if (!(entry.key in files)) {
            return
        }

        const { [entry.key]: removedValue, ...rest } = files
        const serverFile = serverFiles.find((candidate) => candidate.key === entry.key)

        if (serverFile && !serverFile.isTemporary && removedValue === serverFile.value) {
            void deleteStoredFile(entry.key)
        }

        commit(rest)
    }

    const reorder = (to: string) => {
        const from = dragged.current
        dragged.current = null

        if (!from || from === to) {
            return
        }

        const keys = Object.keys(files)
        const nextKeys = moveItem(keys, keys.indexOf(from), keys.indexOf(to))

        commit(Object.fromEntries(nextKeys.map((key) => [key, files[key]])))
    }

    const canAddMore = !isDisabled && (maxFiles === null || entries.length < maxFiles || !props.isMultiple)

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
                        onValueChange={(value: File[]) => value.length && addFiles(value)}
                        onReject={(rejected: Array<{ file: File }>) =>
                            setRejections(rejected.map((rejection) => rejection.file.name))
                        }
                    >
                        <FileInputDropzone
                            className={(dropzone: { dragging: boolean; dragReject: boolean }) =>
                                classNames('fi-fo-file-upload-dropzone', {
                                    'fi-dragging': dropzone.dragging,
                                    'fi-invalid': dropzone.dragReject || Boolean(error),
                                    'fi-disabled': isDisabled,
                                })
                            }
                            pasteTarget={props.isPasteable && !isDisabled ? 'document' : undefined}
                        >
                            <Icon icon={props.icons?.upload} className="fi-fo-file-upload-dropzone-icon" />
                            <span className="fi-fo-file-upload-dropzone-label">
                                {isFilled(props.placeholder) ? plainText(props.placeholder) : null}
                            </span>
                            {!isDisabled && (
                                <FileInputTrigger
                                    {...accessibilityAttributes}
                                    aria-labelledby={`${props.id}-label`}
                                    className="fi-link fi-size-sm fi-fo-file-upload-trigger"
                                >
                                    <span className="fi-link-label">{props.labels?.browse ?? 'Browse'}</span>
                                </FileInputTrigger>
                            )}
                        </FileInputDropzone>
                    </FileInput>

                    {entries.length > 0 && (
                        <ul className="fi-fo-file-upload-items">
                            {entries.map((entry) => (
                                <li
                                    key={entry.key}
                                    className={classNames('fi-fo-file-upload-item', {
                                        'fi-uploading': entry.progress !== null,
                                        'fi-invalid': Boolean(entry.error),
                                    })}
                                    draggable={props.isReorderable && !isDisabled && entry.key in files}
                                    onDragStart={() => {
                                        dragged.current = entry.key
                                    }}
                                    onDragOver={(event: DragEvent) => dragged.current && event.preventDefault()}
                                    onDrop={(event: DragEvent) => {
                                        event.preventDefault()
                                        reorder(entry.key)
                                    }}
                                >
                                    {props.isPreviewable && entry.url && (entry.type ?? '').startsWith('image/') ? (
                                        <img src={entry.url} alt="" className="fi-fo-file-upload-item-preview" />
                                    ) : (
                                        <Icon icon={props.icons?.file} className="fi-fo-file-upload-item-icon" />
                                    )}

                                    <div className="fi-fo-file-upload-item-info">
                                        <span className="fi-fo-file-upload-item-name">{entry.name}</span>
                                        <span className="fi-fo-file-upload-item-details">
                                            {entry.error ??
                                                (entry.progress !== null
                                                    ? `${props.uploadingMessage ?? ''} ${Math.round(entry.progress * 100)}%`
                                                    : entry.size !== null
                                                      ? formatFileSize(entry.size)
                                                      : null)}
                                        </span>
                                        {entry.progress !== null && (
                                            <div
                                                className="fi-fo-file-upload-item-progress"
                                                role="progressbar"
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-valuenow={Math.round(entry.progress * 100)}
                                            >
                                                <div style={{ width: `${Math.round(entry.progress * 100)}%` }} />
                                            </div>
                                        )}
                                    </div>

                                    <div className="fi-fo-file-upload-item-actions">
                                        {props.isOpenable && (entry.openableUrl ?? entry.url) && (
                                            <a
                                                href={entry.openableUrl ?? entry.url ?? undefined}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                title={props.labels?.open}
                                                aria-label={props.labels?.open}
                                                className="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                            >
                                                <Icon icon={props.icons?.open} size="sm" />
                                            </a>
                                        )}
                                        {props.isDownloadable && (entry.downloadableUrl ?? entry.url) && (
                                            <a
                                                href={entry.downloadableUrl ?? entry.url ?? undefined}
                                                download={entry.name}
                                                title={props.labels?.download}
                                                aria-label={props.labels?.download}
                                                className="fi-icon-btn fi-size-sm fi-color fi-color-gray"
                                            >
                                                <Icon icon={props.icons?.download} size="sm" />
                                            </a>
                                        )}
                                        {props.isDeletable && !isDisabled && (
                                            <button
                                                type="button"
                                                title={props.labels?.remove ?? 'Remove'}
                                                aria-label={`${props.labels?.remove ?? 'Remove'}: ${entry.name}`}
                                                className="fi-icon-btn fi-size-sm fi-color fi-color-danger"
                                                onClick={() => remove(entry)}
                                            >
                                                <Icon icon={props.icons?.remove} size="sm" />
                                            </button>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {rejections.length > 0 && (
                    <p role="alert" className="fi-fo-file-upload-error-message">
                        {rejections.join(', ')}
                    </p>
                )}
            </div>
        </FieldWrapper>
    )
}

export const fileUploadComponents = {
    'filament-forms::components.file-upload': FileUpload,
}
