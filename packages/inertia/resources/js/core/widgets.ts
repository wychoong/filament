// What both adapters need to show a widget: the shape of a chart widget's content, the chart's options, the elements
// `charts.ts` reads its colours from, and the URL a chart filter change visits. Chart.js itself is in `charts.ts`,
// loaded in its own chunk the first time a chart is shown.
import type { ChartElements } from './charts.ts'
import { tableUrl } from './table.ts'

export type ChartNode = {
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

export type StatChartNode = {
    key: string | null
    labels: Array<string | number>
    values: Array<number | null>
    class: string
}

export type MountedChart = { update: (data: any) => void; destroy: () => void }

/** Chart.js and the chart logic, in a chunk loaded when the first chart is shown. */
export const loadCharts = () => import('./charts.ts')

/**
 * The options of a chart: an object, or developer-authored JavaScript (`RawJs`), evaluated as the Blade view
 * inlines it. An object is copied, so Chart.js never writes into the page's props.
 */
export function resolveChartOptions(
    options: ChartNode['options'],
): Record<string, unknown> {
    if (options && typeof options === 'object' && 'code' in options) {
        return new Function(`return (${String(options.code)})`)()
    }

    return structuredClone(options ?? {}) as Record<string, unknown>
}

const refIn = (root: HTMLElement, name: string) =>
    root.querySelector<HTMLElement>(`[data-ref="${name}"]`)

/**
 * The canvas and colour elements of a chart widget's frame (`data-ref` attributes, as the Blade view's `x-ref`s).
 */
export function chartElementsIn(root: HTMLElement): ChartElements {
    return {
        root,
        canvas: refIn(root, 'canvas') as HTMLCanvasElement,
        backgroundColorElement: refIn(root, 'backgroundColorElement')!,
        borderColorElement: refIn(root, 'borderColorElement')!,
        textColorElement: refIn(root, 'textColorElement')!,
        gridColorElement: refIn(root, 'gridColorElement')!,
        tooltipBackgroundColorElement: refIn(
            root,
            'tooltipBackgroundColorElement',
        ),
        tooltipTextColorElement: refIn(root, 'tooltipTextColorElement'),
        tooltipBorderColorElement: refIn(root, 'tooltipBorderColorElement'),
    }
}

/**
 * The canvas and colour elements of a stat's sparkline.
 */
export function statChartElementsIn(root: HTMLElement): {
    root: HTMLElement
    canvas: HTMLCanvasElement
    backgroundColorElement: HTMLElement
    borderColorElement: HTMLElement
} {
    return {
        root,
        canvas: refIn(root, 'canvas') as HTMLCanvasElement,
        backgroundColorElement: refIn(root, 'backgroundColorElement')!,
        borderColorElement: refIn(root, 'borderColorElement')!,
    }
}

/**
 * The colour elements of a chart widget's frame, after its canvas: `data-ref` and class of each, in the Blade
 * view's order.
 */
export const chartColorElements: Array<{ ref: string; class: string }> = [
    { ref: 'backgroundColorElement', class: 'fi-wi-chart-bg-color' },
    { ref: 'borderColorElement', class: 'fi-wi-chart-border-color' },
    { ref: 'gridColorElement', class: 'fi-wi-chart-grid-color' },
    { ref: 'textColorElement', class: 'fi-wi-chart-text-color' },
    {
        ref: 'tooltipBackgroundColorElement',
        class: 'fi-wi-chart-tooltip-bg-color',
    },
    { ref: 'tooltipTextColorElement', class: 'fi-wi-chart-tooltip-text-color' },
    {
        ref: 'tooltipBorderColorElement',
        class: 'fi-wi-chart-tooltip-border-color',
    },
]

/**
 * The canvas style of a chart: as wide as the frame, and either capped at the chart's `maxHeight` or as high as
 * the frame.
 */
export function chartCanvasStyle(
    chart: Pick<ChartNode, 'maxHeight'>,
): Record<string, string> {
    return chart.maxHeight
        ? { width: '100%', maxHeight: chart.maxHeight }
        : { width: '100%', height: '100%', maxHeight: '100%' }
}

/**
 * The URL a chart filter change visits: the current URL with the filter under the widget's prefix
 * (`posts_chart_filter=week`), or without it when the empty option is chosen.
 */
export function chartFilterUrl(
    href: string,
    chart: Pick<ChartNode, 'filterParameter'>,
    value: string,
): string {
    return tableUrl(href, { [chart.filterParameter]: value || null })
}
