// Chart.js for chart widgets and stat sparklines, loaded on demand in its own chunk. This is the logic of
// Filament's `chart` and `stats-overview/stat/chart` Alpine components (`packages/widgets/resources/js`), without
// Alpine: the same defaults, theme colours read from the view's colour elements, `--chart-*` custom properties,
// dataset normalisation and update modes. The React and Vue adapters give it the elements and call `update()` with
// new data.
import Chart from 'chart.js/auto'
import { color } from 'chart.js/helpers'
import 'chartjs-adapter-luxon'
import readCustomProperties from '../../../../widgets/resources/js/utilities/custom-properties.js'

type Options = Record<string, any>

type ChartData = { labels?: unknown[]; datasets?: Array<Record<string, any>> }

const darken = (value: any, amount: number): any => {
    if (Array.isArray(value)) {
        return value.map((entry) => darken(entry, amount))
    }

    const parsed = color(value)

    return parsed.valid ? parsed.darken(amount).rgbString() : value
}

const globals = window as unknown as {
    filamentChartJsGlobalPlugins?: unknown[]
    filamentChartJsPlugins?: unknown[]
}

if (
    Array.isArray(globals.filamentChartJsGlobalPlugins) &&
    globals.filamentChartJsGlobalPlugins.length > 0
) {
    Chart.register(...(globals.filamentChartJsGlobalPlugins as any[]))
}

Chart.defaults.plugins.legend.position = 'bottom'

/**
 * Calls `onChange` when the theme changes: the `dark` class on `<html>` (which Filament's theme switcher toggles),
 * or the system preference while the theme follows it.
 */
function watchTheme(onChange: () => void): () => void {
    const observer = new MutationObserver(onChange)
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
    })

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', onChange)

    return () => {
        observer.disconnect()
        media.removeEventListener('change', onChange)
    }
}

const colorOf = (element: Element | null | undefined): string | null =>
    element ? getComputedStyle(element).color : null

export type ChartElements = {
    root: HTMLElement
    canvas: HTMLCanvasElement
    backgroundColorElement: HTMLElement
    borderColorElement: HTMLElement
    textColorElement: HTMLElement
    gridColorElement: HTMLElement
    tooltipBackgroundColorElement?: HTMLElement | null
    tooltipTextColorElement?: HTMLElement | null
    tooltipBorderColorElement?: HTMLElement | null
}

/**
 * A chart widget's chart (`chart.js` in Filament's widgets package).
 */
export function mountChart(
    elements: ChartElements,
    { cachedData, options, type }: { cachedData: ChartData; options: Options | null; type: string },
): { update: (data: ChartData) => void; destroy: () => void } {
    const user = {
        backgroundColor: options?.backgroundColor,
        borderColor: options?.borderColor,
        textColor: options?.color,
        pointBackgroundColor: options?.pointBackgroundColor,
        xGridColor: options?.scales?.x?.grid?.color,
        yGridColor: options?.scales?.y?.grid?.color,
        radialGridColor: options?.scales?.r?.grid?.color,
        radialTicksColor: options?.scales?.r?.ticks?.color,
        tooltipBackgroundColor: options?.plugins?.tooltip?.backgroundColor,
        tooltipTitleColor: options?.plugins?.tooltip?.titleColor,
        tooltipBodyColor: options?.plugins?.tooltip?.bodyColor,
        tooltipBorderColor: options?.plugins?.tooltip?.borderColor,
        lineTension: options?.tension,
        pointStyle: options?.pointStyle,
        barBorderRadius: options?.borderRadius,
        tooltipCornerRadius: options?.plugins?.tooltip?.cornerRadius,
        tooltipBorderWidth: options?.plugins?.tooltip?.borderWidth,
        legendBorderRadius: options?.plugins?.legend?.labels?.borderRadius,
        legendUseBorderRadius: options?.plugins?.legend?.labels?.useBorderRadius,
        legendBoxWidth: options?.plugins?.legend?.labels?.boxWidth,
        borderWidth: options?.borderWidth,
        pointRadius: options?.pointRadius,
    }

    const getSurroundingBackgroundColor = (): string => {
        let element = elements.root.parentElement

        while (element) {
            const backgroundColor = getComputedStyle(element).backgroundColor

            if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
                return backgroundColor
            }

            element = element.parentElement
        }

        return '#ffffff'
    }

    const applyChartColors = (options: Options) => {
        const backgroundColor = colorOf(elements.backgroundColorElement)
        const borderColor = colorOf(elements.borderColorElement)
        const textColor = colorOf(elements.textColorElement)
        const gridColor = colorOf(elements.gridColorElement)
        const resolvedBorderColor = user.borderColor ?? borderColor

        options.backgroundColor = user.backgroundColor ?? backgroundColor
        options.borderColor = resolvedBorderColor
        options.color = user.textColor ?? textColor
        options.pointBackgroundColor = user.pointBackgroundColor ?? resolvedBorderColor

        options.elements ??= {}
        options.elements.bar ??= {}
        options.elements.bar.borderColor = resolvedBorderColor

        if (elements.tooltipBackgroundColorElement) {
            const tooltipTextColor = colorOf(elements.tooltipTextColorElement)

            options.plugins ??= {}
            options.plugins.tooltip ??= {}
            options.plugins.tooltip.backgroundColor =
                user.tooltipBackgroundColor ?? colorOf(elements.tooltipBackgroundColorElement)
            options.plugins.tooltip.titleColor = user.tooltipTitleColor ?? tooltipTextColor
            options.plugins.tooltip.bodyColor = user.tooltipBodyColor ?? tooltipTextColor
            options.plugins.tooltip.borderColor =
                user.tooltipBorderColor ?? colorOf(elements.tooltipBorderColorElement)
        }

        if (['doughnut', 'pie', 'polarArea'].includes(type)) {
            options.elements.arc ??= {}
            options.elements.arc.borderColor = getSurroundingBackgroundColor()
        }

        options.scales.x.grid.color = user.xGridColor ?? gridColor
        options.scales.y.grid.color = user.yGridColor ?? gridColor

        if (type === 'polarArea') {
            options.scales.r.grid.color = user.radialGridColor ?? gridColor
            options.scales.r.ticks.color = user.radialTicksColor ?? textColor
        }
    }

    const applyChartCustomProperties = (options: Options) => {
        const { number, keyword } = readCustomProperties(elements.root)
        const legendBorderRadius = user.legendBorderRadius ?? number('--chart-legend-border-radius', 2)

        options.borderWidth = user.borderWidth ?? number('--chart-border-width', 2)
        options.tension = user.lineTension ?? number('--chart-line-tension', 0)
        options.pointStyle = user.pointStyle ?? keyword('--chart-point-style', 'circle')
        options.pointRadius = user.pointRadius ?? number('--chart-point-radius', 2)

        if (type === 'bar') {
            options.borderRadius = user.barBorderRadius ?? number('--chart-bar-border-radius', 2)
        }

        options.plugins ??= {}
        options.plugins.tooltip ??= {}
        options.plugins.tooltip.cornerRadius =
            user.tooltipCornerRadius ?? number('--chart-tooltip-corner-radius', 4)
        options.plugins.tooltip.borderWidth =
            user.tooltipBorderWidth ?? number('--chart-tooltip-border-width', 0)

        if (options.plugins.legend !== false) {
            options.plugins.legend ??= {}
            options.plugins.legend.labels ??= {}
            options.plugins.legend.labels.borderRadius = legendBorderRadius
            options.plugins.legend.labels.useBorderRadius = user.legendUseBorderRadius ?? legendBorderRadius > 0
            options.plugins.legend.labels.boxWidth = user.legendBoxWidth ?? number('--chart-legend-box-width', 12)
        }
    }

    const normalizeDatasets = (data: ChartData) => {
        for (const dataset of data?.datasets ?? []) {
            if (type === 'bar' && dataset.backgroundColor !== undefined) {
                dataset.borderColor ??= darken(dataset.backgroundColor, 0.2)
                dataset.hoverBorderColor ??= darken(dataset.backgroundColor, 0.3)
            }

            if (type === 'scatter' && dataset.backgroundColor !== undefined) {
                dataset.borderColor ??= dataset.backgroundColor
            }

            if (['line', 'scatter'].includes(type) && dataset.borderColor !== undefined) {
                dataset.pointBackgroundColor ??= dataset.borderColor
            }
        }
    }

    const chartOptions: Options = options ?? {}
    const hasMaxHeight = elements.canvas.style.maxHeight !== '100%'

    chartOptions.animation ??= {}
    chartOptions.animation.duration ??= 0
    chartOptions.font ??= {}
    chartOptions.font.family ??= getComputedStyle(elements.root).fontFamily
    chartOptions.responsive ??= false
    chartOptions.maintainAspectRatio ??= hasMaxHeight
    chartOptions.pointHitRadius ??= 4
    chartOptions.scales ??= {}
    chartOptions.scales.x ??= {}
    chartOptions.scales.x.border ??= {}
    chartOptions.scales.x.border.display ??= false
    chartOptions.scales.x.grid ??= {}
    chartOptions.scales.x.grid.display ??= false
    chartOptions.scales.y ??= {}
    chartOptions.scales.y.border ??= {}
    chartOptions.scales.y.border.display ??= false
    chartOptions.scales.y.grid ??= {}

    if (['doughnut', 'pie', 'polarArea'].includes(type)) {
        chartOptions.scales.x.display ??= false
        chartOptions.scales.y.display ??= false
        chartOptions.scales.y.grid.display ??= false
        chartOptions.elements ??= {}
        chartOptions.elements.arc ??= {}
        chartOptions.plugins ??= {}

        if (chartOptions.plugins.legend !== false) {
            chartOptions.plugins.legend ??= {}
            chartOptions.plugins.legend.labels ??= {}
            chartOptions.plugins.legend.labels.generateLabels ??= (chart: Chart) => {
                const labels = (Chart.overrides as any)[type].plugins.legend.labels.generateLabels(chart)

                for (const label of labels) {
                    label.strokeStyle = darken(label.fillStyle, 0.2)
                }

                return labels
            }
        }
    }

    if (type === 'polarArea') {
        chartOptions.scales.r ??= {}
        chartOptions.scales.r.grid ??= {}
        chartOptions.scales.r.ticks ??= {}
        chartOptions.scales.r.ticks.backdropColor ??= 'transparent'
    }

    applyChartColors(chartOptions)
    applyChartCustomProperties(chartOptions)
    normalizeDatasets(cachedData)

    Chart.getChart(elements.canvas)?.destroy()

    const chart = new Chart(elements.canvas, {
        type: type as any,
        data: cachedData as any,
        options: chartOptions,
        plugins: (globals.filamentChartJsPlugins ?? []) as any[],
    })

    const stopWatchingTheme = watchTheme(() => {
        applyChartColors(chart.options as Options)
        applyChartCustomProperties(chart.options as Options)
        // `'resize'` refreshes per-element options without animating, as the Alpine component explains.
        chart.update('resize')
    })

    const resizeObserver = new ResizeObserver(() => chart.resize())
    resizeObserver.observe(elements.root)

    let resizeTimeout: ReturnType<typeof setTimeout> | null = null
    const onWindowResize = () => {
        if (resizeTimeout) {
            clearTimeout(resizeTimeout)
        }

        resizeTimeout = setTimeout(() => {
            if (chart.currentDevicePixelRatio !== window.devicePixelRatio) {
                chart.resize()
            }
        }, 250)
    }
    window.addEventListener('resize', onWindowResize)

    return {
        update(data) {
            normalizeDatasets(data)
            chart.data = data as any
            chart.update('resize')
        },
        destroy() {
            stopWatchingTheme()
            resizeObserver.disconnect()
            window.removeEventListener('resize', onWindowResize)

            if (resizeTimeout) {
                clearTimeout(resizeTimeout)
            }

            chart.destroy()
        },
    }
}

/**
 * A stat's sparkline (`stats-overview/stat/chart.js` in Filament's widgets package).
 */
export function mountStatChart(
    elements: { root: HTMLElement; canvas: HTMLCanvasElement; backgroundColorElement: HTMLElement; borderColorElement: HTMLElement },
    { labels, values }: { labels: unknown[]; values: Array<number | null> },
): { update: (values: Array<number | null>) => void; destroy: () => void } {
    const readProperties = () => {
        const { number, keyword } = readCustomProperties(elements.root)

        return {
            borderWidth: number('--stat-chart-border-width', 2),
            fill: keyword('--stat-chart-fill', 'start'),
            tension: number('--stat-chart-line-tension', 0.5),
        }
    }

    Chart.getChart(elements.canvas)?.destroy()

    const chart = new Chart(elements.canvas, {
        type: 'line',
        data: {
            labels: labels as any[],
            datasets: [
                {
                    data: values,
                    ...readProperties(),
                    backgroundColor: colorOf(elements.backgroundColorElement),
                    borderColor: colorOf(elements.borderColorElement),
                } as any,
            ],
        },
        options: {
            animation: { duration: 0 },
            elements: { point: { radius: 0 } },
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: { x: { display: false }, y: { display: false } },
        },
    })

    const stopWatchingTheme = watchTheme(() => {
        Object.assign(chart.data.datasets[0], {
            ...readProperties(),
            backgroundColor: colorOf(elements.backgroundColorElement),
            borderColor: colorOf(elements.borderColorElement),
        })
        chart.update('resize')
    })

    return {
        update(newValues) {
            chart.data.labels = newValues.map((_, index) => index)
            chart.data.datasets[0].data = newValues
            chart.update('none')
        },
        destroy() {
            stopWatchingTheme()
            chart.destroy()
        },
    }
}
