<script setup lang="ts">
import {
    Calendar,
    CalendarDay,
    CalendarGrid,
    CalendarHeading,
    CalendarWeekday,
} from '@ui-sdk/vue/calendar'
import { Popover, PopoverContent } from '@ui-sdk/vue/popover'
import { computed, ref } from 'vue'
import {
    dateTimeDisplayText,
    initialCalendarMonth,
    monthNames,
    resolveDayjsLocale,
    today,
    withMonthOfYear,
    withYear,
} from '../../../core/date-time-picker.ts'
import {
    parseDateTimeState,
    toIsoDate,
    toLanguageTag,
    toWeekStartsOn,
    withDate,
    withTime,
} from '../../../core/dates.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import { useAccessibilityAttributes, useLiveUpdates } from './field.ts'

/**
 * Filament's date-time picker (`native(false)`), with the markup of `DateTimePicker::toEmbeddedHtml()`: a read-only
 * trigger showing the state in the display format, and a panel with the month select, year input, calendar grid (UI
 * SDK's `Calendar`: roles, arrow keys, `min` / `max` and unavailable dates) and the time inputs. The panel is a UI
 * SDK popover in the top layer. dayjs and its locales come with this component's chunk (`core/date-time-picker.ts`).
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<string | null>(
    () => props.node.statePath,
)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const isOpen = ref(false)
const trigger = ref<HTMLInputElement | null>(null)
const locale = computed(() => resolveDayjsLocale(p.value.locale))
const parts = computed(() => parseDateTimeState(state.value))
const selectedDate = computed(() => parts.value?.date ?? null)
const month = ref(
    initialCalendarMonth(
        state.value,
        p.value.defaultFocusedDate,
        p.value.minDate,
    ),
)
const isInteractive = computed(() => !p.value.isDisabled && !p.value.isReadOnly)
const displayText = computed(() =>
    dateTimeDisplayText(state.value, locale.value, p.value.displayFormat),
)
const months = computed(() => monthNames(locale.value))
const year = computed(() => Number(month.value.split('-')[0]))
const monthIndex = computed(() => Number(month.value.split('-')[1]) - 1)

const timeUnits = computed(() => [
    { unit: 'hour' as const, max: 23, step: p.value.hoursStep ?? 1 },
    { unit: 'minute' as const, max: 59, step: p.value.minutesStep ?? 1 },
    ...(p.value.hasSeconds
        ? [{ unit: 'second' as const, max: 59, step: p.value.secondsStep ?? 1 }]
        : []),
])

function commit(next: string | null): void {
    const previous = state.value

    setState(next)
    live.onChange(previous)
}

function open(): void {
    if (!isInteractive.value) {
        return
    }

    month.value = initialCalendarMonth(
        state.value,
        p.value.defaultFocusedDate,
        p.value.minDate,
    )
    isOpen.value = true
}

function close(): void {
    isOpen.value = false
    live.onBlur()
}

function onTriggerKeyDown(event: KeyboardEvent): void {
    if (!isInteractive.value) {
        return
    }

    if (
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'ArrowDown'
    ) {
        event.preventDefault()
        open()
    } else if (
        event.key === 'Backspace' ||
        event.key === 'Delete' ||
        event.key === 'Clear'
    ) {
        event.preventDefault()
        commit(null)
    }
}

function selectDate(next: unknown): void {
    if (typeof next !== 'string') {
        return
    }

    commit(withDate(state.value, next))

    if (p.value.shouldCloseOnDateSelection) {
        close()
    }
}

function changeYear(event: Event): void {
    const next = withYear(
        month.value,
        Number((event.target as HTMLInputElement).value),
    )

    if (next) {
        month.value = next
    }
}

function changeTime(unit: 'hour' | 'minute' | 'second', event: Event): void {
    commit(
        withTime(
            state.value,
            { [unit]: Number((event.target as HTMLInputElement).value) },
            today(),
        ),
    )
}
</script>

<template>
    <FieldWrapper :node="node">
        <InputWrapper :node="node" class="fi-fo-date-time-picker">
            <Popover
                :open="isOpen"
                @open-change="(next: boolean) => (next ? open() : close())"
            >
                <div class="fi-async-component-content">
                    <input
                        v-bind="accessibilityAttributes"
                        ref="trigger"
                        :id="p.id"
                        type="text"
                        role="combobox"
                        readonly
                        :aria-controls="`${p.id}-panel`"
                        :aria-expanded="isOpen ? 'true' : 'false'"
                        aria-haspopup="dialog"
                        :autofocus="p.isAutofocused && isInteractive"
                        :disabled="p.isDisabled"
                        :placeholder="
                            isFilled(p.placeholder)
                                ? plainText(p.placeholder)
                                : undefined
                        "
                        class="fi-fo-date-time-picker-trigger fi-fo-date-time-picker-display-text-input"
                        :value="displayText"
                        @click="isOpen ? close() : open()"
                        @keydown="onTriggerKeyDown"
                    />

                    <PopoverContent
                        :id="`${p.id}-panel`"
                        role="dialog"
                        :aria-label="plainText(p.label)"
                        :anchor="trigger"
                        side="bottom"
                        align="start"
                        :side-offset="8"
                        class="fi-fo-date-time-picker-panel"
                    >
                        <Calendar
                            v-if="p.hasDate"
                            :value="selectedDate"
                            :month="month"
                            :min="toIsoDate(p.minDate) ?? undefined"
                            :max="toIsoDate(p.maxDate) ?? undefined"
                            :unavailable="p.disabledDates ?? []"
                            :locale="toLanguageTag(p.locale)"
                            :week-starts-on="toWeekStartsOn(p.firstDayOfWeek)"
                            weekday-format="short"
                            :show-outside-days="false"
                            :time-zone="p.timezone ?? undefined"
                            @month-change="(next: string) => (month = next)"
                            @value-change="selectDate"
                        >
                            <div class="fi-fo-date-time-picker-panel-header">
                                <select
                                    :aria-label="p.labels?.month"
                                    class="fi-fo-date-time-picker-month-select"
                                    :value="monthIndex"
                                    @change="
                                        month = withMonthOfYear(
                                            month,
                                            Number(
                                                (
                                                    $event.target as HTMLSelectElement
                                                ).value,
                                            ),
                                        )
                                    "
                                >
                                    <option
                                        v-for="(label, index) in months"
                                        :key="label"
                                        :value="index"
                                    >
                                        {{ label }}
                                    </option>
                                </select>
                                <input
                                    type="number"
                                    inputmode="numeric"
                                    :aria-label="p.labels?.year"
                                    class="fi-fo-date-time-picker-year-input"
                                    :value="year"
                                    @input="changeYear"
                                />
                            </div>

                            <CalendarHeading>
                                <template
                                    #render="{ props: headingProps, children }"
                                >
                                    <div
                                        v-bind="headingProps"
                                        aria-live="polite"
                                        aria-atomic="true"
                                        class="fi-fo-date-time-picker-calendar-description"
                                    >
                                        <component :is="children" />
                                    </div>
                                </template>
                            </CalendarHeading>

                            <CalendarGrid>
                                <template
                                    #render="{ props: gridProps, state: grid }"
                                >
                                    <div
                                        v-bind="gridProps"
                                        role="grid"
                                        class="fi-fo-date-time-picker-calendar"
                                    >
                                        <div
                                            role="row"
                                            class="fi-fo-date-time-picker-calendar-header"
                                        >
                                            <CalendarWeekday
                                                v-for="(
                                                    weekday, index
                                                ) in grid.weekdays"
                                                :key="weekday"
                                                :index="index"
                                            >
                                                <template
                                                    #render="{
                                                        props: weekdayProps,
                                                        children,
                                                    }"
                                                >
                                                    <div
                                                        v-bind="weekdayProps"
                                                        role="columnheader"
                                                        class="fi-fo-date-time-picker-calendar-header-day"
                                                    >
                                                        <component
                                                            :is="children"
                                                        />
                                                    </div>
                                                </template>
                                            </CalendarWeekday>
                                        </div>
                                        <div
                                            v-for="week in grid.weeks"
                                            :key="week[0].date"
                                            role="row"
                                            class="fi-fo-date-time-picker-calendar-week"
                                        >
                                            <template
                                                v-for="cell in week"
                                                :key="cell.date"
                                            >
                                                <div
                                                    v-if="cell.hidden"
                                                    role="gridcell"
                                                />
                                                <CalendarDay
                                                    v-else
                                                    :value="cell.date"
                                                >
                                                    <template
                                                        #render="{
                                                            props: dayProps,
                                                            state: day,
                                                            children,
                                                        }"
                                                    >
                                                        <div
                                                            v-bind="dayProps"
                                                            role="gridcell"
                                                            :class="[
                                                                'fi-fo-date-time-picker-calendar-day',
                                                                {
                                                                    'fi-fo-date-time-picker-calendar-day-today':
                                                                        day.today,
                                                                    'fi-selected':
                                                                        day.selected,
                                                                    'fi-disabled':
                                                                        day.disabled,
                                                                },
                                                            ]"
                                                        >
                                                            <component
                                                                :is="children"
                                                            />
                                                        </div>
                                                    </template>
                                                </CalendarDay>
                                            </template>
                                        </div>
                                    </div>
                                </template>
                            </CalendarGrid>
                        </Calendar>

                        <div
                            v-if="p.hasTime"
                            class="fi-fo-date-time-picker-time-inputs"
                        >
                            <template
                                v-for="(time, index) in timeUnits"
                                :key="time.unit"
                            >
                                <span
                                    v-if="index > 0"
                                    class="fi-fo-date-time-picker-time-input-separator"
                                    >:</span
                                >
                                <input
                                    :max="time.max"
                                    :min="0"
                                    :step="time.step"
                                    type="number"
                                    inputmode="numeric"
                                    :aria-label="p.labels?.[time.unit]"
                                    :value="parts ? parts[time.unit] : ''"
                                    @input="changeTime(time.unit, $event)"
                                />
                            </template>
                        </div>
                    </PopoverContent>
                </div>
            </Popover>
        </InputWrapper>
    </FieldWrapper>
</template>
