import { usePage as useInertiaPage, usePoll } from '@inertiajs/react'
import { useEffect, useRef, useState } from 'react'
import { tableUrl } from '../../../core/table.ts'
import type { SchemaNode } from '../../../core/types.ts'
import { PageContext, usePage } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import {
    classNames,
    isFilled,
    parseStyle,
    textProps,
} from '../../utilities.tsx'
import { Icon } from '../icon.tsx'
import { Schema } from '../schema.tsx'
import { Table, type TableNode } from '../table/table.tsx'

type WidgetContent = {
    widget: string
    widgetClass: string
    table?: TableNode
    content?: SchemaNode | null
    chart?: ChartNode
    icons?: Record<string, unknown>
}

type ChartNode = {
    type: string
    cachedData: Record<string, unknown>
    options: Record<string, unknown> | { code: string } | null
    heading: string | { html: string } | null
    description: string | { html: string } | null
    accessibleLabel: string
    isCollapsible: boolean
    filters: Array<{ value: string; label: string }>
    filter: string | null
    filterLabel: string
    filterParameter: string
    frameClass: string
    maxHeight: string | null
    isEmpty: boolean
    emptyStateHeading: string | { html: string } | null
    emptyStateDescription: string | { html: string } | null
    emptyStateIcon: string | null
    assistiveContent: string | null
    loadingLabel: string
}

/**
 * A widget on a page (`Livewire` schema component of a widget class). Its content is the page's `widgets` prop
 * under its key: there from the first response, or, for a lazy widget, once the browser has asked for the
 * deferred prop, with Filament's loading section in its place until then. A widget that polls reloads its own
 * content at its polling interval (`only: ['widgets.{key}']`).
 */
export function Widget({ node }: FilamentComponentProps) {
    const key = node.props.widget as string
    const { props } = useInertiaPage<{
        widgets?: Record<string, WidgetContent | null>
    }>()
    const content = props.widgets?.[key]
    const pollingInterval = node.props.pollingInterval as number | null

    usePoll(
        pollingInterval ?? 60_000,
        { only: [`widgets.${key}`] },
        { autoStart: Boolean(pollingInterval) },
    )

    const gridColumn = node.props.widgetGridColumn
    const page = usePage()

    if (content === undefined) {
        return (
            <LoadingSection
                className={gridColumn?.class}
                style={gridColumn?.style}
                label={node.props.loadingLabel}
            />
        )
    }

    if (content === null) {
        return null
    }

    // The icons of a widget's content come with it, as it is a prop of its own.
    const context = {
        ...page,
        icons: { ...page.icons, ...(content.icons as typeof page.icons) },
    }

    return (
        <PageContext.Provider value={context}>
            <div
                className={classNames(
                    'fi-wi-widget',
                    content.widgetClass,
                    gridColumn?.class,
                )}
                style={parseStyle(gridColumn?.style)}
            >
                {content.table ? (
                    <Table table={content.table} isEmbedded />
                ) : content.chart ? (
                    <ChartWidget chart={content.chart} />
                ) : (
                    <Schema schema={content.content ?? null} />
                )}
            </div>
        </PageContext.Provider>
    )
}

/**
 * Filament's loading section (`<x-filament::loading-section>`), shown where a lazy widget will be.
 */
function LoadingSection({
    className,
    style,
    label,
}: {
    className?: string | null
    style?: string | null
    label: string
}) {
    return (
        <div
            role="status"
            aria-busy="true"
            className={classNames(className, 'fi-section fi-loading-section')}
            style={{ height: '8rem', ...parseStyle(style) }}
        >
            <span className="fi-sr-only">{label}</span>
            <div aria-hidden="true" className="fi-loading-placeholder-content">
                <LoadingPlaceholder label={label} />
            </div>
        </div>
    )
}

function LoadingPlaceholder({ label }: { label: string }) {
    return (
        <span aria-hidden="true" className="fi-loading-placeholder">
            <svg
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="fi-icon fi-loading-indicator fi-size-sm fi-loading-indicator-default"
            />
            <span>{label}</span>
        </span>
    )
}

type MountedChart = { update: (data: any) => void; destroy: () => void }

/** Chart.js and the chart logic, in a chunk loaded when the first chart is shown. */
const loadCharts = () => import('./charts.ts')

const refIn = (root: HTMLElement, name: string) =>
    root.querySelector<HTMLElement>(`[data-ref="${name}"]`)

/**
 * The options of a chart: an object, or developer-authored JavaScript (`RawJs`), evaluated as the Blade view
 * inlines it.
 */
function resolveOptions(
    options: ChartNode['options'],
): Record<string, unknown> {
    if (options && typeof options === 'object' && 'code' in options) {
        return new Function(`return (${String(options.code)})`)()
    }

    return structuredClone(options ?? {}) as Record<string, unknown>
}

/**
 * A chart widget, with the markup of the `chart-widget` Blade view (a `fi-section` with the heading, the filter
 * select and the `fi-wi-chart-frame` with its canvas and colour elements), drawn with Chart.js by `charts.ts` (the
 * logic of Filament's `chart` Alpine component, loaded in its own chunk); new data from a poll or a filter change
 * updates the chart in place. Changing the filter visits the URL with the filter under the widget's prefix
 * (`posts_chart_filter=week`), reloading the page's content and widgets.
 */
function ChartWidget({ chart }: { chart: ChartNode }) {
    const { reloadPage } = usePage()
    const frame = useRef<HTMLDivElement>(null)
    const mounted = useRef<MountedChart | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isCollapsed, setIsCollapsed] = useState(false)
    const dataKey = JSON.stringify(chart.cachedData)

    useEffect(() => {
        const element = frame.current

        if (!element || chart.isEmpty) {
            return
        }

        let isCancelled = false

        loadCharts().then(({ mountChart }) => {
            if (isCancelled) {
                return
            }

            mounted.current = mountChart(
                {
                    root: element,
                    canvas: refIn(element, 'canvas') as HTMLCanvasElement,
                    backgroundColorElement: refIn(element, 'backgroundColorElement')!,
                    borderColorElement: refIn(element, 'borderColorElement')!,
                    textColorElement: refIn(element, 'textColorElement')!,
                    gridColorElement: refIn(element, 'gridColorElement')!,
                    tooltipBackgroundColorElement: refIn(element, 'tooltipBackgroundColorElement'),
                    tooltipTextColorElement: refIn(element, 'tooltipTextColorElement'),
                    tooltipBorderColorElement: refIn(element, 'tooltipBorderColorElement'),
                },
                {
                    cachedData: structuredClone(chart.cachedData),
                    options: resolveOptions(chart.options),
                    type: chart.type,
                },
            )
            setIsLoading(false)
        })

        return () => {
            isCancelled = true
            mounted.current?.destroy()
            mounted.current = null
        }
    }, [chart.type, chart.isEmpty])

    useEffect(() => {
        mounted.current?.update(structuredClone(chart.cachedData))
    }, [dataKey])

    const hasHeading = isFilled(chart.heading)
    const hasDescription = isFilled(chart.description)
    const hasFilters = chart.filters.length > 0

    return (
        <section
            className={classNames('fi-section', {
                'fi-section-has-header':
                    hasHeading || hasDescription || hasFilters,
                'fi-collapsible': chart.isCollapsible,
                'fi-collapsed': chart.isCollapsible && isCollapsed,
            })}
        >
            {(hasHeading || hasDescription || hasFilters) && (
                <header
                    className="fi-section-header"
                    onClick={(event) => {
                        if (
                            chart.isCollapsible &&
                            !(event.target as HTMLElement).closest(
                                '.fi-section-header-after-ctn',
                            )
                        ) {
                            setIsCollapsed((current) => !current)
                        }
                    }}
                >
                    <div
                        className={classNames('fi-section-header-content', {
                            'fi-section-header-content-has-heading':
                                hasHeading || hasDescription,
                        })}
                    >
                        {(hasHeading || hasDescription) && (
                            <div className="fi-section-header-text-ctn">
                                {hasHeading && (
                                    <h2
                                        className="fi-section-header-heading"
                                        {...textProps(chart.heading)}
                                    />
                                )}
                                {hasDescription && (
                                    <p
                                        className="fi-section-header-description"
                                        {...textProps(chart.description)}
                                    />
                                )}
                            </div>
                        )}

                        {hasFilters && (
                            <div className="fi-section-header-after-ctn">
                                <div className="fi-input-wrp fi-wi-chart-filter">
                                    <div className="fi-input-wrp-content-ctn fi-input-wrp-content-ctn-ps">
                                        <select
                                            aria-label={chart.filterLabel}
                                            className="fi-select-input fi-select-input-has-inline-prefix"
                                            value={chart.filter ?? ''}
                                            onChange={(event) =>
                                                reloadPage(
                                                    tableUrl(
                                                        window.location.href,
                                                        {
                                                            [chart.filterParameter]:
                                                                event.target
                                                                    .value ||
                                                                null,
                                                        },
                                                    ),
                                                )
                                            }
                                        >
                                            {chart.filter === null && (
                                                <option value="" />
                                            )}
                                            {chart.filters.map((option) => (
                                                <option
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </header>
            )}

            <div className="fi-section-content-ctn">
                <div className="fi-section-content">
                    <div
                        data-loading={isLoading ? 'true' : 'false'}
                        className="fi-async-component"
                        hidden={chart.isEmpty}
                    >
                        {isLoading && (
                            <div
                                role="status"
                                aria-live="polite"
                                aria-busy="true"
                                className="fi-async-component-loading"
                            >
                                <span className="fi-sr-only">
                                    {chart.loadingLabel}
                                </span>
                                <div
                                    aria-hidden="true"
                                    className="fi-loading-placeholder-content"
                                >
                                    <LoadingPlaceholder
                                        label={chart.loadingLabel}
                                    />
                                </div>
                            </div>
                        )}

                        <div
                            inert={isLoading}
                            aria-hidden={isLoading}
                            className="fi-wi-chart-image fi-async-component-content"
                            {...(chart.accessibleLabel
                                ? {
                                      role: 'img',
                                      'aria-label': chart.accessibleLabel,
                                  }
                                : {})}
                        >
                            <div
                                ref={frame}
                                data-chart-type={chart.type}
                                className={chart.frameClass}
                            >
                                <canvas
                                    data-ref="canvas"
                                    aria-hidden="true"
                                    style={
                                        chart.maxHeight
                                            ? {
                                                  width: '100%',
                                                  maxHeight: chart.maxHeight,
                                              }
                                            : {
                                                  width: '100%',
                                                  height: '100%',
                                                  maxHeight: '100%',
                                              }
                                    }
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="backgroundColorElement"
                                    className="fi-wi-chart-bg-color"
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="borderColorElement"
                                    className="fi-wi-chart-border-color"
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="gridColorElement"
                                    className="fi-wi-chart-grid-color"
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="textColorElement"
                                    className="fi-wi-chart-text-color"
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="tooltipBackgroundColorElement"
                                    className="fi-wi-chart-tooltip-bg-color"
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="tooltipTextColorElement"
                                    className="fi-wi-chart-tooltip-text-color"
                                />
                                <span
                                    aria-hidden="true"
                                    data-ref="tooltipBorderColorElement"
                                    className="fi-wi-chart-tooltip-border-color"
                                />
                            </div>
                        </div>

                        {chart.assistiveContent && (
                            <div className="fi-wi-chart-assistive-content fi-sr-only">
                                <p>{chart.assistiveContent}</p>
                            </div>
                        )}
                    </div>

                    {chart.isEmpty && (
                        <div
                            className={classNames('fi-wi-chart-frame', {
                                'fi-wi-chart-frame-no-aspect-ratio': Boolean(
                                    chart.maxHeight,
                                ),
                            })}
                            style={
                                chart.maxHeight
                                    ? { minHeight: chart.maxHeight }
                                    : undefined
                            }
                        >
                            <div className="fi-empty-state fi-empty-state-not-contained">
                                <div className="fi-empty-state-content">
                                    <div className="fi-empty-state-icon-bg">
                                        <Icon
                                            icon={chart.emptyStateIcon}
                                            size="lg"
                                        />
                                    </div>
                                    <div className="fi-empty-state-text-ctn">
                                        <h2
                                            className="fi-empty-state-heading"
                                            {...textProps(
                                                chart.emptyStateHeading,
                                            )}
                                        />
                                        {isFilled(
                                            chart.emptyStateDescription,
                                        ) && (
                                            <p
                                                className="fi-empty-state-description"
                                                {...textProps(
                                                    chart.emptyStateDescription,
                                                )}
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </section>
    )
}

/**
 * A stat's sparkline, drawn with Chart.js by `charts.ts` (the logic of the `stats-overview/stat/chart` Alpine
 * component), with the markup of the stat Blade view. New values from a poll update it in place.
 */
export function StatChart({
    chart,
}: {
    chart: {
        key: string | null
        labels: Array<string | number>
        values: Array<number | null>
        class: string
    }
}) {
    const element = useRef<HTMLDivElement>(null)
    const mounted = useRef<MountedChart | null>(null)
    const valuesKey = JSON.stringify(chart.values)

    useEffect(() => {
        const host = element.current

        if (!host) {
            return
        }

        let isCancelled = false

        loadCharts().then(({ mountStatChart }) => {
            if (isCancelled) {
                return
            }

            mounted.current = mountStatChart(
                {
                    root: host,
                    canvas: refIn(host, 'canvas') as HTMLCanvasElement,
                    backgroundColorElement: refIn(host, 'backgroundColorElement')!,
                    borderColorElement: refIn(host, 'borderColorElement')!,
                },
                { labels: [...chart.labels], values: [...chart.values] },
            )
        })

        return () => {
            isCancelled = true
            mounted.current?.destroy()
            mounted.current = null
        }
    }, [chart.key])

    useEffect(() => {
        mounted.current?.update([...chart.values])
    }, [valuesKey])

    return (
        <div>
            <div ref={element} className={chart.class}>
                <canvas data-ref="canvas" aria-hidden="true" />
                <span
                    aria-hidden="true"
                    data-ref="backgroundColorElement"
                    className="fi-wi-stats-overview-stat-chart-bg-color"
                />
                <span
                    aria-hidden="true"
                    data-ref="borderColorElement"
                    className="fi-wi-stats-overview-stat-chart-border-color"
                />
            </div>
        </div>
    )
}
