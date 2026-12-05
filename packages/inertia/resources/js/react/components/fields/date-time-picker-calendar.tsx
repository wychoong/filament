import {
    Calendar,
    CalendarDay,
    CalendarGrid,
    CalendarHeading,
    CalendarWeekday,
} from '@ui-sdk/react/calendar'
import { Popover, PopoverContent } from '@ui-sdk/react/popover'
import dayjs from 'dayjs/esm'
import customParseFormat from 'dayjs/esm/plugin/customParseFormat'
import localeData from 'dayjs/esm/plugin/localeData'
import advancedFormat from 'dayjs/esm/plugin/advancedFormat'
import { useMemo, useState } from 'react'
import {
    parseDateTimeState,
    toIsoDate,
    toLanguageTag,
    toWeekStartsOn,
    withDate,
    withTime,
} from '../../../core/dates.ts'
import { useFieldState } from '../../context.tsx'
import type { FilamentComponentProps } from '../../registry.tsx'
import { classNames, isFilled, plainText } from '../../utilities.tsx'
import { locales } from './date-time-picker-locales.ts'
import {
    FieldWrapper,
    InputWrapper,
    useAccessibilityAttributes,
} from './field-wrapper.tsx'
import { useLiveUpdates } from './live.ts'

dayjs.extend(customParseFormat)
dayjs.extend(localeData)
dayjs.extend(advancedFormat)

function resolveLocale(locale: string): string {
    const definition = locales[locale] ?? locales.en

    // Registers the locale without changing dayjs's global one.
    return dayjs.locale(definition, undefined, true) ?? 'en'
}

function today(): string {
    return dayjs().format('YYYY-MM-DD')
}

/**
 * Filament's date-time picker (`native(false)`), with the markup of `DateTimePicker::toEmbeddedHtml()`: a read-only
 * trigger showing the state in the display format, and a panel with the month select, year input, calendar grid
 * (UI SDK's `Calendar`: roles, arrow keys, `min` / `max` and unavailable dates) and the time inputs. The panel is a UI
 * SDK popover in the top layer.
 */
export default function CalendarDateTimePicker({ node }: FilamentComponentProps) {
    const props = node.props
    const [state, setState] = useFieldState<string | null>(node.statePath)
    const accessibilityAttributes = useAccessibilityAttributes(node)
    const live = useLiveUpdates(node)
    const [isOpen, setIsOpen] = useState(false)
    const [trigger, setTrigger] = useState<HTMLInputElement | null>(null)
    const locale = useMemo(() => resolveLocale(props.locale ?? 'en'), [
        props.locale,
    ])
    const parts = parseDateTimeState(state)
    const selectedDate = parts?.date ?? null
    const [month, setMonth] = useState<string>(
        (selectedDate ?? toIsoDate(props.defaultFocusedDate) ?? toIsoDate(props.minDate) ?? today()).slice(0, 7),
    )
    const hasDate = Boolean(props.hasDate)
    const hasTime = Boolean(props.hasTime)
    const isInteractive = !props.isDisabled && !props.isReadOnly

    const displayText = parts
        ? dayjs(state as string, 'YYYY-MM-DD HH:mm:ss')
              .locale(locale)
              .format(props.displayFormat ?? 'YYYY-MM-DD HH:mm:ss')
        : ''

    const months: string[] = useMemo(
        () => dayjs().locale(locale).localeData().months(),
        [locale],
    )

    const commit = (next: string | null) => {
        setState(next)
        live.onChange(state)
    }

    const open = () => {
        if (!isInteractive) {
            return
        }

        setMonth((selectedDate ?? toIsoDate(props.defaultFocusedDate) ?? toIsoDate(props.minDate) ?? today()).slice(0, 7))
        setIsOpen(true)
    }

    const close = () => {
        setIsOpen(false)
        live.onBlur()
    }

    const [year, monthOfYear] = month.split('-')

    const timeInput = (
        unit: 'hour' | 'minute' | 'second',
        max: number,
        step: number,
    ) => (
        <input
            max={max}
            min={0}
            step={step}
            type="number"
            inputMode="numeric"
            aria-label={props.labels?.[unit]}
            value={parts ? parts[unit] : ''}
            onChange={(event) =>
                commit(
                    withTime(
                        state,
                        { [unit]: Number(event.target.value) },
                        today(),
                    ),
                )
            }
        />
    )

    return (
        <FieldWrapper node={node}>
            <InputWrapper node={node} className="fi-fo-date-time-picker">
                <Popover
                    open={isOpen}
                    onOpenChange={(next: boolean) => (next ? open() : close())}
                >
                    <div className="fi-async-component-content">
                        <input
                            {...accessibilityAttributes}
                            ref={setTrigger}
                            id={props.id}
                            type="text"
                            role="combobox"
                            readOnly
                            aria-controls={`${props.id}-panel`}
                            aria-expanded={isOpen ? 'true' : 'false'}
                            aria-haspopup="dialog"
                            autoFocus={props.isAutofocused && isInteractive}
                            disabled={props.isDisabled}
                            placeholder={
                                isFilled(props.placeholder)
                                    ? plainText(props.placeholder)
                                    : undefined
                            }
                            className="fi-fo-date-time-picker-trigger fi-fo-date-time-picker-display-text-input"
                            value={displayText}
                            onClick={() => (isOpen ? close() : open())}
                            onKeyDown={(event) => {
                                if (!isInteractive) {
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
                            }}
                        />

                        <PopoverContent
                            id={`${props.id}-panel`}
                            role="dialog"
                            aria-label={plainText(props.label)}
                            anchor={trigger}
                            side="bottom"
                            align="start"
                            sideOffset={8}
                            className="fi-fo-date-time-picker-panel"
                        >
                            {hasDate && (
                                <Calendar
                                    value={selectedDate}
                                    month={month}
                                    onMonthChange={(next: string) =>
                                        setMonth(next)
                                    }
                                    onValueChange={(next: unknown) => {
                                        if (typeof next !== 'string') {
                                            return
                                        }

                                        commit(withDate(state, next))

                                        if (props.shouldCloseOnDateSelection) {
                                            close()
                                        }
                                    }}
                                    min={toIsoDate(props.minDate) ?? undefined}
                                    max={toIsoDate(props.maxDate) ?? undefined}
                                    unavailable={props.disabledDates ?? []}
                                    locale={toLanguageTag(props.locale)}
                                    weekStartsOn={toWeekStartsOn(
                                        props.firstDayOfWeek,
                                    )}
                                    weekdayFormat="short"
                                    showOutsideDays={false}
                                    timeZone={props.timezone ?? undefined}
                                >
                                    <div className="fi-fo-date-time-picker-panel-header">
                                        <select
                                            aria-label={props.labels?.month}
                                            className="fi-fo-date-time-picker-month-select"
                                            value={Number(monthOfYear) - 1}
                                            onChange={(event) =>
                                                setMonth(
                                                    `${year}-${String(Number(event.target.value) + 1).padStart(2, '0')}`,
                                                )
                                            }
                                        >
                                            {months.map((label, index) => (
                                                <option
                                                    key={label}
                                                    value={index}
                                                >
                                                    {label}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="number"
                                            inputMode="numeric"
                                            aria-label={props.labels?.year}
                                            className="fi-fo-date-time-picker-year-input"
                                            value={Number(year)}
                                            onChange={(event) => {
                                                const nextYear = Number(
                                                    event.target.value,
                                                )

                                                if (
                                                    nextYear >= 1 &&
                                                    nextYear <= 9999
                                                ) {
                                                    setMonth(
                                                        `${String(nextYear).padStart(4, '0')}-${monthOfYear}`,
                                                    )
                                                }
                                            }}
                                        />
                                    </div>

                                    <CalendarHeading
                                        aria-live="polite"
                                        aria-atomic="true"
                                        className="fi-fo-date-time-picker-calendar-description"
                                        render={<div />}
                                    />

                                    <CalendarGrid
                                        render={<div role="grid" />}
                                        className="fi-fo-date-time-picker-calendar"
                                    >
                                        {(grid: {
                                            weekdays: number[]
                                            weeks: Array<
                                                Array<{
                                                    date: string
                                                    hidden?: boolean
                                                }>
                                            >
                                        }) => (
                                            <>
                                                <div
                                                    role="row"
                                                    className="fi-fo-date-time-picker-calendar-header"
                                                >
                                                    {grid.weekdays.map(
                                                        (weekday, index) => (
                                                            <CalendarWeekday
                                                                key={weekday}
                                                                index={index}
                                                                render={
                                                                    <div role="columnheader" />
                                                                }
                                                                className="fi-fo-date-time-picker-calendar-header-day"
                                                            />
                                                        ),
                                                    )}
                                                </div>
                                                {grid.weeks.map((week) => (
                                                    <div
                                                        key={week[0].date}
                                                        role="row"
                                                        className="fi-fo-date-time-picker-calendar-week"
                                                    >
                                                        {week.map((cell) =>
                                                            cell.hidden ? (
                                                                <div
                                                                    key={
                                                                        cell.date
                                                                    }
                                                                    role="gridcell"
                                                                />
                                                            ) : (
                                                                <CalendarDay
                                                                    key={
                                                                        cell.date
                                                                    }
                                                                    value={
                                                                        cell.date
                                                                    }
                                                                    render={
                                                                        <div role="gridcell" />
                                                                    }
                                                                    className={(dayState: {
                                                                        today: boolean
                                                                        selected: boolean
                                                                        disabled: boolean
                                                                    }) =>
                                                                        classNames(
                                                                            'fi-fo-date-time-picker-calendar-day',
                                                                            {
                                                                                'fi-fo-date-time-picker-calendar-day-today':
                                                                                    dayState.today,
                                                                                'fi-selected':
                                                                                    dayState.selected,
                                                                                'fi-disabled':
                                                                                    dayState.disabled,
                                                                            },
                                                                        )
                                                                    }
                                                                />
                                                            ),
                                                        )}
                                                    </div>
                                                ))}
                                            </>
                                        )}
                                    </CalendarGrid>
                                </Calendar>
                            )}

                            {hasTime && (
                                <div className="fi-fo-date-time-picker-time-inputs">
                                    {timeInput('hour', 23, props.hoursStep ?? 1)}
                                    <span className="fi-fo-date-time-picker-time-input-separator">
                                        :
                                    </span>
                                    {timeInput(
                                        'minute',
                                        59,
                                        props.minutesStep ?? 1,
                                    )}
                                    {props.hasSeconds && (
                                        <>
                                            <span className="fi-fo-date-time-picker-time-input-separator">
                                                :
                                            </span>
                                            {timeInput(
                                                'second',
                                                59,
                                                props.secondsStep ?? 1,
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </PopoverContent>
                    </div>
                </Popover>
            </InputWrapper>
        </FieldWrapper>
    )
}
