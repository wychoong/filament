import { usePage as useInertiaPage } from '@inertiajs/react'
import {
    Tabs as TabsRoot,
    TabsList,
    TabsPanel,
    TabsTab,
} from '@ui-sdk/react/tabs'
import { useMemo, useState, type ReactNode } from 'react'
import { tableUrl } from '../../../core/table.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useCondition, usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    textProps,
} from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { ChildSchema } from '../schema.tsx'
import { Tooltip } from '../tooltip.tsx'

/**
 * The `Tabs` schema component, with the markup of `Tabs::toEmbeddedHtml()` (`fi-sc-tabs`, the `fi-tabs`
 * header with its `fi-sc-tabs-tablist`, `fi-tabs-item` buttons and `fi-sc-tabs-tab` panels). UI SDK's `Tabs`
 * provides the behaviour (roles, roving focus, arrow keys, vertical orientation, panels linked to tabs).
 *
 * Tabs are selected in the browser, as the Alpine component selects them: the initial tab is the one named in
 * the query string (`persistTabInQueryString()`), else the one stored in the browser (`persistTab()`), else
 * `activeTab()`; selecting one writes the query string or the storage the same way. Tabs that follow a host
 * property (`livewireProperty()`, such as a record page's relation managers) only have the selected tab's
 * content: selecting another visits the URL that sets the property (`?relation=1`) and reloads the page's
 * content, keeping the form state typed so far.
 */
export function Tabs({ node }: FilamentComponentProps) {
    const props = node.props
    const tabs = (node.schemas?.default?.components ?? []) as ComponentNode[]
    const livewireProperty = props.livewireProperty as string | null

    if (livewireProperty) {
        return <PropertyTabs node={node} tabs={tabs} />
    }

    return <BrowserTabs node={node} tabs={tabs} />
}

function BrowserTabs({
    node,
    tabs,
}: {
    node: ComponentNode
    tabs: ComponentNode[]
}) {
    const props = node.props
    const keys = tabs.map((tab) => String(tab.props.tabKey))
    const storageKey = props.id ? `filament:tabs:active:${props.id}` : null

    const [value, setValue] = useState<string | null>(() => {
        const queryStringKey = props.tabQueryStringKey as string | null

        if (queryStringKey) {
            const fromQueryString = new URLSearchParams(
                window.location.search,
            ).get(queryStringKey)

            if (fromQueryString !== null && keys.includes(fromQueryString)) {
                return fromQueryString
            }
        }

        if (props.isTabPersisted && storageKey) {
            const stored = window.localStorage.getItem(storageKey)

            if (stored !== null) {
                try {
                    const parsed = JSON.parse(stored)

                    if (keys.includes(parsed)) {
                        return parsed
                    }
                } catch {
                    // A value stored by something else is ignored.
                }
            }
        }

        return keys[(props.activeTab ?? 1) - 1] ?? keys[0] ?? null
    })

    const select = (key: string) => {
        setValue(key)

        if (props.isTabPersisted && storageKey) {
            window.localStorage.setItem(storageKey, JSON.stringify(key))
        }

        // As the Alpine component does: the URL is replaced in place, without a visit.
        if (props.tabQueryStringKey) {
            const url = new URL(window.location.href)
            url.searchParams.set(props.tabQueryStringKey, key)
            window.history.replaceState(
                window.history.state,
                document.title,
                url.toString(),
            )
        }
    }

    return (
        <TabsFrame
            node={node}
            tabs={tabs}
            value={value}
            onSelect={select}
            isPending={false}
        />
    )
}

function PropertyTabs({
    node,
    tabs,
}: {
    node: ComponentNode
    tabs: ComponentNode[]
}) {
    const props = node.props
    const { reloadPage } = usePage()
    const { props: inertiaProps } = useInertiaPage<{
        page?: { queryStringParameters?: Record<string, string> }
    }>()
    const parameter =
        inertiaProps.page?.queryStringParameters?.[props.livewireProperty] ??
        null
    const [isPending, setIsPending] = useState(false)
    const activeKey = String(props.activeTabKey ?? '')

    const select = (key: string) => {
        if (key === activeKey || isPending || !parameter) {
            return
        }

        setIsPending(true)

        reloadPage(
            tableUrl(window.location.href, {
                [parameter]: key === '' ? null : key,
            }),
            () => setIsPending(false),
        )
    }

    return (
        <TabsFrame
            node={node}
            tabs={tabs}
            value={activeKey}
            onSelect={select}
            isPending={isPending}
        />
    )
}

function TabsFrame({
    node,
    tabs,
    value,
    onSelect,
    isPending,
}: {
    node: ComponentNode
    tabs: ComponentNode[]
    value: string | null
    onSelect: (key: string) => void
    isPending: boolean
}) {
    const props = node.props
    const hasTabPanels = props.hasTabPanels !== false
    const isVertical = Boolean(props.isVertical)
    const isContained = Boolean(props.isContained)

    const header = (list: ReactNode) => (
        <div
            className={classNames('fi-tabs', {
                'fi-contained': isContained,
                'fi-vertical': isVertical,
            })}
        >
            <RenderHooks hooks={props.startRenderHooks} />
            {list}
            <RenderHooks hooks={props.endRenderHooks} />
        </div>
    )

    const rootClassName = classNames('fi-sc-tabs', {
        'fi-contained': isContained,
        'fi-vertical': isVertical,
    })

    // Without panels the tabs are a group of toggle buttons, as Blade renders them (`aria-pressed`).
    if (!hasTabPanels) {
        return (
            <div id={props.id ?? undefined} className={rootClassName}>
                {header(
                    <div
                        role="group"
                        aria-label={props.label}
                        className="fi-sc-tabs-tablist"
                    >
                        {tabs.map((tab) => (
                            <TabButton
                                key={tab.key ?? tab.props.tabKey}
                                tab={tab}
                                isActive={String(tab.props.tabKey) === value}
                                onSelect={onSelect}
                            />
                        ))}
                    </div>,
                )}
            </div>
        )
    }

    return (
        <TabsRoot
            id={props.id ?? undefined}
            className={rootClassName}
            value={value}
            orientation={isVertical ? 'vertical' : 'horizontal'}
            onValueChange={(next: string | null) => {
                if (next !== null) {
                    onSelect(next)
                }
            }}
        >
            {header(
                <TabsList
                    aria-label={props.label}
                    aria-disabled={isPending ? 'true' : undefined}
                    className={classNames('fi-sc-tabs-tablist', {
                        'fi-disabled': isPending,
                    })}
                >
                    {tabs.map((tab) => (
                        <TabButton
                            key={tab.key ?? tab.props.tabKey}
                            tab={tab}
                            isActive={String(tab.props.tabKey) === value}
                        />
                    ))}
                </TabsList>,
            )}

            {tabs.map((tab) => (
                <TabPanel
                    key={tab.key ?? tab.props.tabKey}
                    tab={tab}
                    isActive={String(tab.props.tabKey) === value}
                />
            ))}
        </TabsRoot>
    )
}

/**
 * A tab's header button: its icon, label and badge, as `Tabs::toEmbeddedHtml()` renders them. A tab hidden
 * by a client-side condition (`visible(When…)`) is not shown.
 */
function TabButton({
    tab,
    isActive,
    onSelect,
}: {
    tab: ComponentNode
    isActive: boolean
    onSelect?: (key: string) => void
}) {
    const props = tab.props
    const isVisible = useCondition(tab.visibility)
    const icon = props.icon ? <Icon icon={props.icon} /> : null

    const content = (
        <>
            {props.iconPosition !== 'after' && icon}
            <span className="fi-tabs-item-label" {...textProps(props.label)} />
            {props.iconPosition === 'after' && icon}
            <TabBadge tab={tab} />
        </>
    )

    const className = classNames('fi-tabs-item', { 'fi-active': isActive })

    if (onSelect) {
        return (
            <button
                type="button"
                id={props.tabId}
                data-tab-key={props.tabKey}
                aria-pressed={isActive}
                className={className}
                hidden={!isVisible}
                onClick={() => onSelect(String(props.tabKey))}
            >
                {content}
            </button>
        )
    }

    return (
        <TabsTab
            value={String(props.tabKey)}
            id={props.tabId}
            data-tab-key={props.tabKey}
            disabled={!isVisible}
            hidden={!isVisible}
            className={className}
        >
            {content}
        </TabsTab>
    )
}

function TabBadge({ tab }: { tab: ComponentNode }) {
    const props = tab.props

    if (!isFilled(props.badge)) {
        return null
    }

    const icon = props.badgeIcon ? (
        <Icon icon={props.badgeIcon} size="sm" />
    ) : null

    const badge = (
        <span
            className={props.badgeAttributes?.class ?? 'fi-badge fi-size-sm'}
            style={parseStyle(props.badgeAttributes?.style)}
        />
    )

    const children = (
        <>
            {props.badgeIconPosition !== 'after' && icon}
            <span className="fi-badge-label-ctn">
                <span className="fi-badge-label" {...textProps(props.badge)} />
            </span>
            {props.badgeIconPosition === 'after' && icon}
        </>
    )

    return (
        <Tooltip content={props.badgeTooltip} render={badge}>
            {children}
        </Tooltip>
    )
}

/**
 * A tab's panel (`fi-sc-tabs-tab`), kept in the page while another tab is selected, as Blade keeps it
 * (hidden by the `fi-active` class), so its fields keep their state and their errors can be found.
 */
function TabPanel({
    tab,
    isActive,
}: {
    tab: ComponentNode
    isActive: boolean
}) {
    const props = tab.props

    return (
        <TabsPanel
            value={String(props.tabKey)}
            id={props.panelId}
            keepMounted
            className={classNames('fi-sc-tabs-tab', { 'fi-active': isActive })}
        >
            <ChildSchema node={tab} />
        </TabsPanel>
    )
}

/**
 * A tab rendered on its own (outside `Tabs`): its content.
 */
export function Tab({ node }: FilamentComponentProps) {
    return <ChildSchema node={node} />
}

function RenderHooks({ hooks }: { hooks?: string[] }) {
    const html = useMemo(() => (hooks ?? []).join(''), [hooks])

    if (!html.trim()) {
        return null
    }

    return <div dangerouslySetInnerHTML={{ __html: html }} />
}

export const tabsComponents = {
    'filament-schemas::components.tabs': Tabs,
    'filament-schemas::components.tabs.tab': Tab,
}
