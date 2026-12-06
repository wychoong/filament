// dayjs and the date logic of Filament's date-time picker (`native(false)`) that is not about the state's shape (that
// is `dates.ts`): the locale, today, the display text, the month names and the month a calendar opens on. dayjs and
// its locales make this a chunk of its own, loaded with the picker by both adapters.
import dayjs from 'dayjs/esm'
import advancedFormat from 'dayjs/esm/plugin/advancedFormat'
import customParseFormat from 'dayjs/esm/plugin/customParseFormat'
import localeData from 'dayjs/esm/plugin/localeData'
import { locales } from './date-time-picker-locales.ts'
import { parseDateTimeState, toIsoDate } from './dates.ts'

dayjs.extend(customParseFormat)
dayjs.extend(localeData)
dayjs.extend(advancedFormat)

/** Registers Filament's locale with dayjs, without changing dayjs's global one, and returns dayjs's name for it. */
export function resolveDayjsLocale(locale: string | null | undefined): string {
    const definition = locales[locale ?? 'en'] ?? locales.en

    return dayjs.locale(definition, undefined, true) ?? 'en'
}

export function today(): string {
    return dayjs().format('YYYY-MM-DD')
}

/** The state in the picker's display format, or an empty string for a blank state. */
export function dateTimeDisplayText(
    state: unknown,
    dayjsLocale: string,
    displayFormat: string | null | undefined,
): string {
    if (!parseDateTimeState(state)) {
        return ''
    }

    return dayjs(state as string, 'YYYY-MM-DD HH:mm:ss')
        .locale(dayjsLocale)
        .format(displayFormat ?? 'YYYY-MM-DD HH:mm:ss')
}

/** The month names of a locale, January first. */
export function monthNames(dayjsLocale: string): string[] {
    return dayjs().locale(dayjsLocale).localeData().months()
}

/**
 * The month (`YYYY-MM`) the calendar shows when it opens: the selected date's, else the default focused date's, else
 * the minimum date's, else today's.
 */
export function initialCalendarMonth(
    state: unknown,
    defaultFocusedDate: unknown,
    minDate: unknown,
): string {
    const selectedDate = parseDateTimeState(state)?.date ?? null

    return (
        selectedDate ??
        toIsoDate(defaultFocusedDate) ??
        toIsoDate(minDate) ??
        today()
    ).slice(0, 7)
}

/** The month after choosing a month of the year (0 for January) in the month select. */
export function withMonthOfYear(month: string, monthIndex: number): string {
    return `${month.split('-')[0]}-${String(monthIndex + 1).padStart(2, '0')}`
}

/** The month after typing a year, or `null` while the year is outside 1 to 9999. */
export function withYear(month: string, year: number): string | null {
    if (!(year >= 1 && year <= 9999)) {
        return null
    }

    return `${String(year).padStart(4, '0')}-${month.split('-')[1]}`
}
