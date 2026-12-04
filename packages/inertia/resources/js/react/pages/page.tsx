import { router, usePage as useInertiaPage } from '@inertiajs/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
    createFormStore,
    type NotificationNode,
    type PageNode,
} from '../../core/index.ts'
import { Notifications } from '../components/notifications.tsx'
import { MissingView } from '../components/missing.tsx'
import { Schema } from '../components/schema.tsx'
import { PageContext, type PageContextValue } from '../context.tsx'
import { classNames, isFilled, textProps } from '../utilities.tsx'

export const ENDPOINT_HEADER = 'X-Filament-Endpoint'

type SharedProps = {
    filament: {
        panel: {
            id: string
            brandName: unknown
            hasDarkMode: boolean
            isDarkModeForced: boolean
        }
        notifications: NotificationNode[]
        icons: PageNode['icons']
    }
    errors: Record<string, string | string[]>
}

/**
 * The page component Inertia renders for every Filament page (`filament/page`). The page's form state
 * lives in a store in the browser, and is sent back to the page's own URL when a form is submitted.
 */
export default function FilamentPage({
    page,
    missingView,
}: {
    page: PageNode
    missingView?: string
}) {
    const { props } = useInertiaPage<SharedProps>()
    const shared = props.filament
    const store = useMemo(() => createFormStore(page.state), [page.url])
    const [isSubmitting, setIsSubmitting] = useState(false)

    // Edits made while a request is in flight are applied again on top of the state it returns.
    const pendingRequests = useRef(0)
    const editsDuringRequest = useRef(new Map<string, unknown>())

    useEffect(() => {
        store.replace(page.state)

        for (const [statePath, value] of editsDuringRequest.current) {
            store.set(statePath, value)
        }

        editsDuringRequest.current.clear()
    }, [page.state])

    const post = (endpoint: string, data: Record<string, unknown>) => {
        router.post(page.url, { ...data, _state: store.getState() } as never, {
            headers: { [ENDPOINT_HEADER]: endpoint },
            preserveScroll: true,
            preserveState: true,
            onStart: () => {
                pendingRequests.current++
                setIsSubmitting(endpoint === 'submit')
            },
            onFinish: () => {
                pendingRequests.current--
                setIsSubmitting(false)
            },
        })
    }

    const context: PageContextValue = {
        store,
        errors: props.errors ?? {},
        icons: { ...shared?.icons, ...page.icons },
        url: page.url,
        isSubmitting,
        submit: (handler: string) => post('submit', { _method_name: handler }),
        refreshSchema: (statePath: string, oldValue: unknown) =>
            post('schema', { _updated: statePath, _old: oldValue ?? null }),
        setState: (statePath: string, value: unknown) => {
            store.set(statePath, value)

            if (pendingRequests.current > 0) {
                editsDuringRequest.current.set(statePath, value)
            }
        },
    }

    useEffect(() => {
        document.title = page.title
    }, [page.title])

    return (
        <PageContext.Provider value={context}>
            <div className="fi-layout">
                <div
                    className="fi-main-ctn"
                    style={{ display: 'flex', opacity: 1 }}
                >
                    <main
                        id="fi-main-content"
                        tabIndex={-1}
                        className={classNames('fi-main', page.maxContentWidth)}
                    >
                        <div className="fi-page">
                            <div className="fi-page-header-main-ctn">
                                {(isFilled(page.heading) ||
                                    isFilled(page.subheading)) && (
                                    <header
                                        className={classNames('fi-header', {
                                            'fi-header-has-subheading':
                                                isFilled(page.subheading),
                                        })}
                                    >
                                        <div>
                                            {isFilled(page.heading) && (
                                                <h1
                                                    className="fi-header-heading"
                                                    {...textProps(page.heading)}
                                                />
                                            )}
                                            {isFilled(page.subheading) && (
                                                <p
                                                    className="fi-header-subheading"
                                                    {...textProps(
                                                        page.subheading,
                                                    )}
                                                />
                                            )}
                                        </div>
                                    </header>
                                )}

                                <div className="fi-page-main">
                                    <div className="fi-page-content">
                                        {missingView ? (
                                            <MissingView view={missingView} />
                                        ) : (
                                            <Schema schema={page.content} />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </main>
                </div>
            </div>

            <Notifications notifications={shared?.notifications ?? []} />
        </PageContext.Provider>
    )
}
