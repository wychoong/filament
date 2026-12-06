import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import {
    filesFromState,
    uploadActionIdentity,
    uploadFile,
    type UploadContext,
} from '../../../../core/file-upload.ts'
import type { ComponentNode } from '../../../../core/types.ts'
import { useFieldState, useModalLevel, usePage } from '../../../context.ts'
import { useLiveUpdates } from '../field.ts'

/**
 * What both upload interfaces need (`UploadContext` in the shared core): the field's state as an ordered map of keys
 * to stored paths or upload references, writing it (live fields refresh), the upload request (with the open actions
 * for a field in a modal) and deleting a stored file through the field's `deleteUploadedFile()`.
 */
export function useUploadContext(node: MaybeRefOrGetter<ComponentNode>) {
    const page = usePage()
    const nestingIndex = useModalLevel()
    const [state, setState] = useFieldState<unknown>(
        () => toValue(node).statePath,
    )
    const live = useLiveUpdates(node)
    const files = computed(() => filesFromState(state.value))

    const context = (): UploadContext => ({
        files: files.value,
        commit: (next) => {
            const previous = state.value

            setState(next)
            live.onChange(previous)
            live.onBlur()
        },
        upload: (file, onProgress, signal) => {
            const { mountedActions: _mountedActions, ...pageState } =
                page.store.getState()

            return uploadFile({
                file,
                componentKey: toValue(node).key ?? '',
                state: pageState,
                action: uploadActionIdentity(
                    (page.store.get('mountedActions') ?? []) as Array<
                        Record<string, any>
                    >,
                    nestingIndex,
                ),
                onProgress,
                signal,
            })
        },
        deleteStoredFile: (fileKey) =>
            page
                .callComponentMethod(
                    toValue(node).key ?? '',
                    'deleteUploadedFile',
                    { fileKey },
                    nestingIndex,
                )
                .catch(() => {}),
        readLatest: () => page.store.get(toValue(node).statePath ?? ''),
    })

    return { files, context }
}
