/**
 * Mounts one of Filament's existing Alpine components (such as the `chart` widget's) on an element rendered by
 * React, without Alpine or Livewire on the page, so the component's prebuilt module is used unchanged and needs
 * no build of its own.
 *
 * The module default-exports a factory that returns Alpine's data object. The adapter supplies what such an
 * object uses from Alpine and Livewire:
 *
 * - `$el`, `$refs` (the elements with a `data-ref` attribute inside the root), `$nextTick()` and `$dispatch()`;
 * - `$wire.$el`, the element Livewire would dispatch server events on (`updateChartData`): here it is the
 *   widget's root, on which `dispatch()` sends the same events when React receives new data;
 * - a minimal global `Alpine` (`effect()`, `store('theme')`, `release()`, `debounce()`), defined only when the
 *   page has no Alpine. `effect()` runs again when the theme class on `<html>` changes, which is the one store
 *   these components react to.
 */

type AlpineData = Record<string, any> & {
    init?: () => void
    destroy?: () => void
}

type Factory = (config: Record<string, unknown>) => AlpineData

const modules = new Map<string, Promise<Factory>>()

function loadFactory(src: string): Promise<Factory> {
    if (!modules.has(src)) {
        modules.set(
            src,
            import(/* @vite-ignore */ src).then(
                (module: { default: Factory }) => module.default,
            ),
        )
    }

    return modules.get(src)!
}

function ensureAlpineShim(): void {
    const target = window as unknown as { Alpine?: unknown }

    if (target.Alpine) {
        return
    }

    target.Alpine = {
        effect(callback: () => void) {
            callback()

            const observer = new MutationObserver(() => callback())
            observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['class'],
            })

            return observer
        },
        release(effect: MutationObserver | null | undefined) {
            effect?.disconnect()
        },
        store(name: string) {
            if (name === 'theme') {
                return (
                    window.localStorage.getItem('filament:theme:mode') ??
                    'system'
                )
            }

            return undefined
        },
        debounce<T extends (...args: any[]) => void>(callback: T, wait = 250) {
            let timeout: ReturnType<typeof setTimeout> | undefined

            return (...args: Parameters<T>) => {
                clearTimeout(timeout)
                timeout = setTimeout(() => callback(...args), wait)
            }
        },
    }
}

export type MountedAlpineComponent = {
    /** Sends an event as Livewire would dispatch it from the server (`$wire.$el`). */
    dispatch: (name: string, detail: unknown) => void
    destroy: () => void
}

/**
 * Loads the module and mounts its component on the element. Resolves to `null` if the element was unmounted
 * (`isCancelled()`) before the module loaded.
 */
export async function mountAlpineComponent(
    element: HTMLElement,
    src: string,
    config: Record<string, unknown>,
    isCancelled: () => boolean,
): Promise<MountedAlpineComponent | null> {
    const factory = await loadFactory(src)

    if (isCancelled()) {
        return null
    }

    ensureAlpineShim()

    const refs: Record<string, HTMLElement> = {}

    element.querySelectorAll<HTMLElement>('[data-ref]').forEach((child) => {
        refs[child.dataset.ref as string] = child
    })

    const eventTarget = element
    const data = factory(config)

    Object.assign(data, {
        $el: element,
        $refs: refs,
        $wire: { $el: eventTarget },
        $nextTick: (callback?: () => void) =>
            new Promise<void>((resolve) =>
                queueMicrotask(() => {
                    callback?.()
                    resolve()
                }),
            ),
        $dispatch: (name: string, detail?: unknown) =>
            element.dispatchEvent(
                new CustomEvent(name, { detail, bubbles: true }),
            ),
    })

    data.init?.()

    return {
        dispatch: (name, detail) =>
            eventTarget.dispatchEvent(new CustomEvent(name, { detail })),
        destroy: () => data.destroy?.(),
    }
}
