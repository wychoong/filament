<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import {
    loadCharts,
    type MountedChart,
    type StatChartNode,
    statChartElementsIn,
} from '../../../core/widgets.ts'

/**
 * A stat's sparkline, drawn with Chart.js by `core/charts.ts` (the logic of the `stats-overview/stat/chart` Alpine
 * component), with the markup of the stat Blade view. New values from a poll update it in place.
 */
const props = defineProps<{ chart: StatChartNode }>()

const element = ref<HTMLDivElement | null>(null)
let mounted: MountedChart | null = null
let mountId = 0

const unmountChart = () => {
    mountId++
    mounted?.destroy()
    mounted = null
}

watch(
    [() => props.chart.key, element],
    () => {
        unmountChart()

        const host = element.value

        if (!host) {
            return
        }

        const id = mountId

        loadCharts().then(({ mountStatChart }) => {
            if (id !== mountId) {
                return
            }

            mounted = mountStatChart(statChartElementsIn(host), {
                labels: [...props.chart.labels],
                values: [...props.chart.values],
            })
        })
    },
    { flush: 'post' },
)

watch(
    () => JSON.stringify(props.chart.values),
    () => mounted?.update([...props.chart.values]),
)

onBeforeUnmount(unmountChart)
</script>

<template>
    <div>
        <div ref="element" :class="chart.class">
            <canvas data-ref="canvas" aria-hidden="true" />
            <span
                aria-hidden="true"
                data-ref="backgroundColorElement"
                class="fi-wi-stats-overview-stat-chart-bg-color"
            />
            <span
                aria-hidden="true"
                data-ref="borderColorElement"
                class="fi-wi-stats-overview-stat-chart-border-color"
            />
        </div>
    </div>
</template>
