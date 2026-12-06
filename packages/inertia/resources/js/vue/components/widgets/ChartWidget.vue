<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import { isFilled } from '../../../core/text.ts'
import {
    type ChartNode,
    chartCanvasStyle,
    chartColorElements,
    chartElementsIn,
    chartFilterUrl,
    loadCharts,
    type MountedChart,
    resolveChartOptions,
} from '../../../core/widgets.ts'
import { usePage } from '../../context.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import LoadingPlaceholder from './LoadingPlaceholder.vue'

/**
 * A chart widget, with the markup of the `chart-widget` Blade view (a `fi-section` with the heading, the filter
 * select and the `fi-wi-chart-frame` with its canvas and colour elements), drawn with Chart.js by `core/charts.ts`
 * (loaded in its own chunk); new data from a poll or a filter change updates the chart in place. Changing the filter
 * visits the URL with the filter under the widget's prefix (`posts_chart_filter=week`), reloading the page's content
 * and widgets.
 */
const props = defineProps<{ chart: ChartNode }>()

// The chart's data and options are copied from the raw props (`toRaw()`): `structuredClone()` refuses Vue's reactive
// proxies, and Chart.js must never write into the page's props.

const page = usePage()
const frame = ref<HTMLDivElement | null>(null)
const isLoading = ref(true)
const isCollapsed = ref(false)
let mounted: MountedChart | null = null
let mountId = 0

const unmountChart = () => {
    mountId++
    mounted?.destroy()
    mounted = null
}

watch(
    [() => props.chart.type, () => props.chart.isEmpty, frame],
    () => {
        unmountChart()

        const element = frame.value

        if (!element || props.chart.isEmpty) {
            return
        }

        const id = mountId

        loadCharts().then(({ mountChart }) => {
            if (id !== mountId) {
                return
            }

            mounted = mountChart(chartElementsIn(element), {
                cachedData: structuredClone(toRaw(props.chart.cachedData)),
                options: resolveChartOptions(toRaw(props.chart.options)),
                type: props.chart.type,
            })
            isLoading.value = false
        })
    },
    { flush: 'post' },
)

watch(
    () => JSON.stringify(props.chart.cachedData),
    () => mounted?.update(structuredClone(toRaw(props.chart.cachedData))),
)

onBeforeUnmount(unmountChart)

const hasHeading = computed(() => isFilled(props.chart.heading))
const hasDescription = computed(() => isFilled(props.chart.description))
const hasFilters = computed(() => props.chart.filters.length > 0)
const hasHeader = computed(
    () => hasHeading.value || hasDescription.value || hasFilters.value,
)

function toggleCollapsed(event: MouseEvent): void {
    if (
        props.chart.isCollapsible &&
        !(event.target as HTMLElement).closest('.fi-section-header-after-ctn')
    ) {
        isCollapsed.value = !isCollapsed.value
    }
}

function changeFilter(event: Event): void {
    page.reloadPage(
        chartFilterUrl(
            window.location.href,
            props.chart,
            (event.target as HTMLSelectElement).value,
        ),
    )
}
</script>

<template>
    <section
        :class="[
            'fi-section',
            {
                'fi-section-has-header': hasHeader,
                'fi-collapsible': chart.isCollapsible,
                'fi-collapsed': chart.isCollapsible && isCollapsed,
            },
        ]"
    >
        <header
            v-if="hasHeader"
            class="fi-section-header"
            @click="toggleCollapsed"
        >
            <div
                :class="[
                    'fi-section-header-content',
                    {
                        'fi-section-header-content-has-heading':
                            hasHeading || hasDescription,
                    },
                ]"
            >
                <div
                    v-if="hasHeading || hasDescription"
                    class="fi-section-header-text-ctn"
                >
                    <TextContent
                        v-if="hasHeading"
                        tag="h2"
                        class="fi-section-header-heading"
                        :text="chart.heading"
                    />
                    <TextContent
                        v-if="hasDescription"
                        tag="p"
                        class="fi-section-header-description"
                        :text="chart.description"
                    />
                </div>

                <div v-if="hasFilters" class="fi-section-header-after-ctn">
                    <div class="fi-input-wrp fi-wi-chart-filter">
                        <div
                            class="fi-input-wrp-content-ctn fi-input-wrp-content-ctn-ps"
                        >
                            <select
                                :aria-label="chart.filterLabel"
                                class="fi-select-input fi-select-input-has-inline-prefix"
                                :value="chart.filter ?? ''"
                                @change="changeFilter"
                            >
                                <option v-if="chart.filter === null" value="" />
                                <option
                                    v-for="option in chart.filters"
                                    :key="option.value"
                                    :value="option.value"
                                >
                                    {{ option.label }}
                                </option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </header>

        <div class="fi-section-content-ctn">
            <div class="fi-section-content">
                <div
                    :data-loading="isLoading ? 'true' : 'false'"
                    class="fi-async-component"
                    :hidden="chart.isEmpty"
                >
                    <div
                        v-if="isLoading"
                        role="status"
                        aria-live="polite"
                        aria-busy="true"
                        class="fi-async-component-loading"
                    >
                        <span class="fi-sr-only">{{ chart.loadingLabel }}</span>
                        <div
                            aria-hidden="true"
                            class="fi-loading-placeholder-content"
                        >
                            <LoadingPlaceholder :label="chart.loadingLabel" />
                        </div>
                    </div>

                    <div
                        :inert="isLoading"
                        :aria-hidden="isLoading ? 'true' : undefined"
                        class="fi-wi-chart-image fi-async-component-content"
                        :role="chart.accessibleLabel ? 'img' : undefined"
                        :aria-label="chart.accessibleLabel || undefined"
                    >
                        <div
                            ref="frame"
                            :data-chart-type="chart.type"
                            :class="chart.frameClass"
                        >
                            <canvas
                                data-ref="canvas"
                                aria-hidden="true"
                                :style="chartCanvasStyle(chart)"
                            />
                            <span
                                v-for="element in chartColorElements"
                                :key="element.ref"
                                aria-hidden="true"
                                :data-ref="element.ref"
                                :class="element.class"
                            />
                        </div>
                    </div>

                    <div
                        v-if="chart.assistiveContent"
                        class="fi-wi-chart-assistive-content fi-sr-only"
                    >
                        <p>{{ chart.assistiveContent }}</p>
                    </div>
                </div>

                <div
                    v-if="chart.isEmpty"
                    :class="[
                        'fi-wi-chart-frame',
                        {
                            'fi-wi-chart-frame-no-aspect-ratio': Boolean(
                                chart.maxHeight,
                            ),
                        },
                    ]"
                    :style="
                        chart.maxHeight
                            ? { minHeight: chart.maxHeight }
                            : undefined
                    "
                >
                    <div class="fi-empty-state fi-empty-state-not-contained">
                        <div class="fi-empty-state-content">
                            <div class="fi-empty-state-icon-bg">
                                <Icon :icon="chart.emptyStateIcon" size="lg" />
                            </div>
                            <div class="fi-empty-state-text-ctn">
                                <TextContent
                                    tag="h2"
                                    class="fi-empty-state-heading"
                                    :text="chart.emptyStateHeading"
                                />
                                <TextContent
                                    v-if="isFilled(chart.emptyStateDescription)"
                                    tag="p"
                                    class="fi-empty-state-description"
                                    :text="chart.emptyStateDescription"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>
