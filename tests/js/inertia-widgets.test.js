import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    chartCanvasStyle,
    chartColorElements,
    chartFilterUrl,
    resolveChartOptions,
} from '../../packages/inertia/resources/js/core/widgets.ts'

test('`resolveChartOptions()` copies an options object, so Chart.js never writes into the page props', () => {
    const options = { scales: { y: { beginAtZero: true } } }
    const resolved = resolveChartOptions(options)

    assert.deepEqual(resolved, options)
    assert.notEqual(resolved, options)
    assert.notEqual(resolved.scales, options.scales)
    assert.deepEqual(resolveChartOptions(null), {})
})

test('`resolveChartOptions()` evaluates developer-authored JavaScript options', () => {
    const resolved = resolveChartOptions({
        code: '{ plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: (value) => value + "%" } } } }',
    })

    assert.equal(resolved.plugins.legend.display, false)
    assert.equal(resolved.scales.y.ticks.callback(5), '5%')
})

test('`chartFilterUrl()` sets the filter under the widget\'s parameter and keeps the rest of the query', () => {
    const chart = { filterParameter: 'posts_chart_filter' }

    assert.equal(
        chartFilterUrl('https://example.com/admin?tab=one&posts_chart_filter=week', chart, 'month'),
        'https://example.com/admin?tab=one&posts_chart_filter=month',
    )
    assert.equal(
        chartFilterUrl('https://example.com/admin?posts_chart_filter=week&tab=one', chart, ''),
        'https://example.com/admin?tab=one',
    )
})

test('a chart\'s canvas is capped at its maximum height, or fills its frame', () => {
    assert.deepEqual(chartCanvasStyle({ maxHeight: '300px' }), { width: '100%', maxHeight: '300px' })
    assert.deepEqual(chartCanvasStyle({ maxHeight: null }), { width: '100%', height: '100%', maxHeight: '100%' })
})

test('a chart\'s colour elements are the ones `charts.ts` reads, in the Blade view\'s order', () => {
    assert.deepEqual(
        chartColorElements.map((element) => element.ref),
        [
            'backgroundColorElement',
            'borderColorElement',
            'gridColorElement',
            'textColorElement',
            'tooltipBackgroundColorElement',
            'tooltipTextColorElement',
            'tooltipBorderColorElement',
        ],
    )
})
