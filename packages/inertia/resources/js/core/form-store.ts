import { getPath, setPath, type State } from './paths.ts'

export type Listener = () => void

export type FormStore = {
    get: (path?: string | null) => unknown
    set: (path: string, value: unknown) => void
    getState: () => State
    replace: (state: State) => void
    subscribe: (listener: Listener) => () => void
    getVersion: () => number
}

/**
 * Holds the state of a page's forms in the browser. Updates replace the state object, so
 * `getState()` snapshots can be compared by reference (as `useSyncExternalStore` requires).
 */
export function createFormStore(initialState: State = {}): FormStore {
    let state: State = initialState
    let version = 0
    const listeners = new Set<Listener>()

    const notify = () => {
        version++

        for (const listener of [...listeners]) {
            listener()
        }
    }

    return {
        get: (path) => getPath(state, path),
        set: (path, value) => {
            if (Object.is(getPath(state, path), value)) {
                return
            }

            state = setPath(state, path, value)
            notify()
        },
        getState: () => state,
        replace: (nextState) => {
            state = nextState
            notify()
        },
        subscribe: (listener) => {
            listeners.add(listener)

            return () => {
                listeners.delete(listener)
            }
        },
        getVersion: () => version,
    }
}
