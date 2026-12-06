<script setup lang="ts">
import { isFilled } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import type { StatChartNode } from '../../../core/widgets.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'
import StatChart from './StatChart.vue'

/**
 * A stat of a stats overview widget, with the same markup as its Blade view, and its chart.
 */
defineProps<{ node: ComponentNode }>()
</script>

<template>
    <component
        :is="node.props.url ? 'a' : 'div'"
        :class="node.props.class ?? 'fi-wi-stats-overview-stat'"
        :href="node.props.url ?? undefined"
        :target="
            node.props.url && node.props.shouldOpenUrlInNewTab
                ? '_blank'
                : undefined
        "
    >
        <div class="fi-wi-stats-overview-stat-content">
            <div class="fi-wi-stats-overview-stat-label-ctn">
                <Icon
                    v-if="node.props.icon"
                    :icon="node.props.icon as string"
                />
                <TextContent
                    class="fi-wi-stats-overview-stat-label"
                    :text="node.props.label"
                />
            </div>

            <TextContent
                v-if="isFilled(node.props.value)"
                tag="div"
                class="fi-wi-stats-overview-stat-value"
                :text="node.props.value"
            />
            <TextContent
                v-else
                tag="div"
                class="fi-wi-stats-overview-stat-placeholder"
                :text="node.props.placeholder"
            />

            <div
                v-if="isFilled(node.props.description)"
                :class="node.props.descriptionClass"
            >
                <Icon
                    v-if="
                        node.props.descriptionIcon &&
                        node.props.descriptionIconPosition === 'before'
                    "
                    :icon="node.props.descriptionIcon as string"
                />
                <TextContent :text="node.props.description" />
                <Icon
                    v-if="
                        node.props.descriptionIcon &&
                        node.props.descriptionIconPosition !== 'before'
                    "
                    :icon="node.props.descriptionIcon as string"
                />
            </div>
        </div>

        <StatChart
            v-if="node.props.chart"
            :chart="node.props.chart as StatChartNode"
        />
    </component>
</template>
