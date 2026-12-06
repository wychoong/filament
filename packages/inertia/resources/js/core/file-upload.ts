import { acceptsFile } from './fields.ts'
import { readCookie } from './http.ts'
import type { ImageEditorConfig } from './image-editor.ts'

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

/** A file shown by the default interface: stored, uploaded, or still uploading. */
export type UploadEntry = {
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

/** Previews of files uploaded in this browser session, by reference, kept across server responses. */
export const previews = new Map<string, string>()

export function generateKey(): string {
    return (
        window.crypto?.randomUUID?.() ??
        `${Date.now()}-${Math.random().toString(36).slice(2)}`
    )
}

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

            if (
                request.status >= 200 &&
                request.status < 300 &&
                response?.reference
            ) {
                resolve(response as UploadResponse)

                return
            }

            const errors = response?.errors as
                Record<string, string[]> | undefined
            const message = errors ? Object.values(errors)[0]?.[0] : null

            reject(
                new Error(message ?? `The upload failed (${request.status}).`),
            )
        })

        request.addEventListener('error', () =>
            reject(new Error('The upload failed.')),
        )
        signal?.addEventListener('abort', () => request.abort())
        request.send(body)
    })
}

/** Runs tasks with at most `limit` at a time (`maxParallelUploads()`), all at once without a limit. */
export function createTaskQueue(getLimit: () => number | null | undefined) {
    let running = 0
    const waiting: Array<() => void> = []

    return <T>(task: () => Promise<T>): Promise<T> =>
        new Promise<T>((resolve, reject) => {
            const start = () => {
                running++
                task()
                    .then(resolve, reject)
                    .finally(() => {
                        running--
                        waiting.shift()?.()
                    })
            }

            const limit = getLimit()

            if (!limit || running < limit) {
                start()
            } else {
                waiting.push(start)
            }
        })
}

/**
 * "Browse" and "Remove" in the field's locale, from the FilePond locale strings Filament ships (loaded on demand).
 */
export async function loadUploadLabels(
    locale: string | undefined,
): Promise<{ browse: string; remove: string }> {
    const { filePondLocales } = await import('./file-upload-locales.ts')
    const strings =
        filePondLocales[locale ?? 'en'] ??
        filePondLocales[(locale ?? 'en').split(/[-_]/)[0]] ??
        filePondLocales.en
    const browse = strings.labelIdle
        ?.match(/<span[^>]*filepond--label-action[^>]*>([^<]*)<\/span>/)?.[1]
        ?.trim()

    return {
        browse: browse || 'Browse',
        remove: strings.labelButtonRemoveItem || 'Remove',
    }
}

/** The field's state as an ordered map of keys to stored paths or upload references. */
export function filesFromState(state: unknown): Record<string, string> {
    if (state && typeof state === 'object') {
        return Object.fromEntries(
            Object.entries(state).filter(
                ([, value]) => typeof value === 'string',
            ),
        ) as Record<string, string>
    }

    return typeof state === 'string' && state !== ''
        ? { [generateKey()]: state }
        : {}
}

/** The open actions the upload request names, for a field in a modal (up to the modal's level). */
export function uploadActionIdentity(
    stack: Array<Record<string, any>>,
    nestingIndex: number | null,
): Record<string, unknown> | null {
    if (nestingIndex === null) {
        return null
    }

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

    return {
        ...toLevel(stack[level]),
        parents: stack.slice(0, level).map(toLevel),
    }
}

/** What both interfaces need from the adapter: the field's files, writing them, uploading and deleting. */
export type UploadContext = {
    files: Record<string, string>
    commit: (next: Record<string, string>) => void
    upload: (
        file: File,
        onProgress?: (fraction: number) => void,
        signal?: AbortSignal,
    ) => Promise<UploadResponse>
    deleteStoredFile: (fileKey: string) => Promise<unknown>
    readLatest: () => unknown
}

export function readLatestFiles(latest: unknown): Record<string, string> {
    return latest && typeof latest === 'object'
        ? { ...(latest as Record<string, string>) }
        : {}
}

export type DefaultFileUploadState = {
    uploads: Record<string, UploadEntry>
    rejections: string[]
    /** The image open in the editor, and the entry it replaces when saved. */
    editing: { file: File; entry: UploadEntry | null } | null
}

/**
 * The default upload interface's behaviour, shared by the adapters: the entries shown (in the state's order: stored
 * and uploaded files, and files still uploading), adding files (accepted types, sizes and the file limit checked in
 * the browser, uploads queued to `maxParallelUploads()`, the image editor opened first for an image without the
 * required aspect ratio), removing (deleting a stored file through the field's `deleteUploadedFile()`), reordering,
 * and editing an image (the editor chunk is loaded with `loadImageEditor`).
 */
export function createDefaultFileUpload(
    getOptions: () => {
        props: Record<string, any>
        context: UploadContext
    },
    loadImageEditor: () => Promise<typeof import('./image-editor.ts')>,
) {
    let state: DefaultFileUploadState = {
        uploads: {},
        rejections: [],
        editing: null,
    }
    const listeners = new Set<() => void>()
    // The files chosen in this browser session, by entry key, so an uploaded image can be edited without a download.
    const localFiles = new Map<string, File>()
    const enqueue = createTaskQueue(() => getOptions().props.maxParallelUploads)

    const set = (changes: Partial<DefaultFileUploadState>) => {
        state = { ...state, ...changes }
        listeners.forEach((listener) => listener())
    }

    const updateUpload = (key: string, changes: Partial<UploadEntry>) => {
        if (state.uploads[key]) {
            set({
                uploads: {
                    ...state.uploads,
                    [key]: { ...state.uploads[key], ...changes },
                },
            })
        }
    }

    const entries = (): UploadEntry[] => {
        const { props, context } = getOptions()
        const serverFiles: ServerFile[] = props.files ?? []

        return [
            ...Object.entries(context.files).map(([key, value]) => {
                const serverFile = serverFiles.find(
                    (candidate) =>
                        candidate.key === key || candidate.value === value,
                )
                const local = state.uploads[key]

                return {
                    key,
                    name:
                        local?.name ??
                        serverFile?.name ??
                        value.split('/').pop() ??
                        value,
                    size: local?.size ?? serverFile?.size ?? null,
                    type: local?.type ?? serverFile?.type ?? null,
                    url: previews.get(value) ?? serverFile?.url ?? null,
                    openableUrl: serverFile?.openableUrl ?? null,
                    downloadableUrl: serverFile?.downloadableUrl ?? null,
                    progress: null,
                    error: null,
                }
            }),
            ...Object.values(state.uploads).filter(
                (entry) => !(entry.key in context.files),
            ),
        ]
    }

    const maxFiles = (): number | null => {
        const { props } = getOptions()

        return props.isMultiple ? (props.maxFiles ?? null) : 1
    }

    const addFiles = async (chosen: File[], isEdited = false) => {
        const { props, context } = getOptions()
        const editor: ImageEditorConfig | null = props.imageEditor ?? null

        // An image without the aspect ratio the field asks for opens the editor first, as Blade's `beforeAddFile`.
        if (
            !isEdited &&
            editor?.automaticallyOpenForAspectRatio &&
            chosen.length === 1 &&
            chosen[0].type.startsWith('image/')
        ) {
            const { hasAspectRatio, canOpenImageEditor } =
                await loadImageEditor()

            if (
                !(await hasAspectRatio(
                    chosen[0],
                    editor.automaticallyOpenForAspectRatio,
                )) &&
                canOpenImageEditor(
                    chosen[0],
                    editor,
                    Boolean(props.canEditSvgs),
                )
            ) {
                set({ editing: { file: chosen[0], entry: null } })

                return
            }
        }

        const limit = maxFiles()
        const maxSize = props.maxSize ? props.maxSize * 1024 : undefined
        const minSize = props.minSize ? props.minSize * 1024 : undefined
        const rejections: string[] = []
        let remaining =
            limit === null
                ? Infinity
                : limit - (props.isMultiple ? entries().length : 0)

        // An edited image replaces the one it was made from, which `remove()` has just taken out.
        if (isEdited) {
            remaining++
        }

        for (const file of chosen) {
            if (!acceptsFile(file, props.acceptedFileTypes ?? null)) {
                rejections.push(file.name)

                continue
            }

            if (
                (maxSize && file.size > maxSize) ||
                (minSize && file.size < minSize)
            ) {
                rejections.push(file.name)

                continue
            }

            if (remaining <= 0) {
                if (props.labels?.maxFiles) {
                    rejections.push(props.labels.maxFiles)
                }

                break
            }

            remaining--

            const key = generateKey()
            const previewUrl = file.type.startsWith('image/')
                ? URL.createObjectURL(file)
                : null

            set({
                uploads: {
                    ...state.uploads,
                    [key]: {
                        key,
                        name: file.name,
                        size: file.size,
                        type: file.type,
                        url: previewUrl,
                        progress: 0,
                        error: null,
                    },
                },
            })

            localFiles.set(key, file)

            enqueue(() =>
                context.upload(file, (fraction) =>
                    updateUpload(key, { progress: fraction }),
                ),
            )
                .then((response) => {
                    if (previewUrl) {
                        previews.set(response.reference, previewUrl)
                    }

                    const latest = getOptions().context
                    const latestFiles = readLatestFiles(latest.readLatest())

                    latest.commit(
                        props.isMultiple
                            ? { ...latestFiles, [key]: response.reference }
                            : { [key]: response.reference },
                    )

                    updateUpload(key, { progress: null })
                })
                .catch((uploadError: Error) =>
                    updateUpload(key, {
                        progress: null,
                        error: uploadError.message,
                    }),
                )
        }

        set({ rejections })
    }

    const remove = (entry: UploadEntry) => {
        const { props, context } = getOptions()
        const { [entry.key]: _removed, ...uploads } = state.uploads

        set({ uploads })

        if (!(entry.key in context.files)) {
            return
        }

        const { [entry.key]: removedValue, ...rest } = context.files
        const serverFile = ((props.files ?? []) as ServerFile[]).find(
            (candidate) => candidate.key === entry.key,
        )

        if (
            serverFile &&
            !serverFile.isTemporary &&
            removedValue === serverFile.value
        ) {
            void context.deleteStoredFile(entry.key)
        }

        context.commit(rest)
    }

    return {
        getState: () => state,
        subscribe: (listener: () => void) => {
            listeners.add(listener)

            return () => {
                listeners.delete(listener)
            }
        },
        entries,
        addFiles,
        remove,
        setRejections: (rejections: string[]) => set({ rejections }),
        /** Stored and uploaded files reorder; files still uploading keep their place. */
        reorder: (keys: string[]) => {
            const { context } = getOptions()

            context.commit(
                Object.fromEntries(
                    keys
                        .filter((key) => key in context.files)
                        .map((key) => [key, context.files[key]]),
                ),
            )
        },
        edit: async (entry: UploadEntry) => {
            const { props } = getOptions()
            const editor: ImageEditorConfig | null = props.imageEditor ?? null
            let file = localFiles.get(entry.key) ?? null

            if (!file && entry.url) {
                const blob = await (
                    await fetch(entry.url, { cache: 'no-store' })
                ).blob()
                file = new File([blob], entry.name, {
                    type: entry.type ?? blob.type,
                })
            }

            if (!file || !editor) {
                return
            }

            const { canOpenImageEditor } = await loadImageEditor()

            if (canOpenImageEditor(file, editor, Boolean(props.canEditSvgs))) {
                set({ editing: { file, entry } })
            }
        },
        saveEdited: (file: File) => {
            const entry = state.editing?.entry ?? null

            set({ editing: null })

            if (entry) {
                remove(entry)
            }

            void addFiles([file], true)
        },
        cancelEditing: () => set({ editing: null }),
        /** Whether more files can be chosen. */
        canAddMore: () => {
            const { props } = getOptions()
            const limit = maxFiles()

            return (
                !props.isDisabled &&
                (limit === null ||
                    entries().length < limit ||
                    !props.isMultiple)
            )
        },
        isReorderingFiles: () => {
            const { props, context } = getOptions()

            return (
                Boolean(props.isReorderable) &&
                !props.isDisabled &&
                Object.keys(context.files).length > 1
            )
        },
    }
}

/** An entry's details: its error, its upload progress, or its size. */
export function uploadEntryDetails(
    entry: UploadEntry,
    uploadingMessage: string | null | undefined,
    formatSize: (size: number) => string,
): string | null {
    return (
        entry.error ??
        (entry.progress !== null
            ? `${uploadingMessage ?? ''} ${Math.round(entry.progress * 100)}%`
            : entry.size !== null
              ? formatSize(entry.size)
              : null)
    )
}

/** The warning for options only FilePond supports, which the default interface ignores. */
export function filePondOnlyOptionsWarning(
    statePath: string | null,
    options: string[],
): string | null {
    return options.length > 0
        ? `The file upload field [${statePath}] uses options that only FilePond supports, which the default upload interface ignores: ${options.join(', ')}. Use \`Filament\\Inertia\\Forms\\Components\\FileUpload::make()->filepond()\` to keep them.`
        : null
}
