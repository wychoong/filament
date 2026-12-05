/**
 * Helpers for the state of Filament's date-time picker (`native(false)`): a `YYYY-MM-DD HH:mm:ss` string in the
 * picker's own timezone (the server's state casts convert it), as `date-time-picker.js` writes it.
 */

export type DateTimeParts = {
    date: string
    hour: number
    minute: number
    second: number
}

function pad(value: number): string {
    return String(value).padStart(2, '0')
}

/** The date and time of a state, or `null` when the state is blank or not a date. */
export function parseDateTimeState(state: unknown): DateTimeParts | null {
    if (typeof state !== 'string' || state.trim() === '') {
        return null
    }

    const match = state
        .trim()
        .match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/)

    if (!match) {
        return null
    }

    return {
        date: match[1],
        hour: Number(match[2] ?? 0),
        minute: Number(match[3] ?? 0),
        second: Number(match[4] ?? 0),
    }
}

export function formatDateTimeState(parts: DateTimeParts): string {
    return `${parts.date} ${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`
}

/** The state with another date, keeping its time (midnight when it had none). */
export function withDate(state: unknown, date: string): string {
    const parts = parseDateTimeState(state) ?? {
        date,
        hour: 0,
        minute: 0,
        second: 0,
    }

    return formatDateTimeState({ ...parts, date })
}

/** The state with another time, keeping its date (`today` when it had none). */
export function withTime(
    state: unknown,
    time: Partial<Pick<DateTimeParts, 'hour' | 'minute' | 'second'>>,
    today: string,
): string {
    const parts = parseDateTimeState(state) ?? {
        date: today,
        hour: 0,
        minute: 0,
        second: 0,
    }

    const clamp = (value: number | undefined, max: number, fallback: number) =>
        value === undefined || Number.isNaN(value)
            ? fallback
            : Math.min(Math.max(Math.trunc(value), 0), max)

    return formatDateTimeState({
        date: parts.date,
        hour: clamp(time.hour, 23, parts.hour),
        minute: clamp(time.minute, 59, parts.minute),
        second: clamp(time.second, 59, parts.second),
    })
}

/** The `YYYY-MM-DD` date of a date limit (`minDate()`, `maxDate()`), which may carry a time. */
export function toIsoDate(value: unknown): string | null {
    return parseDateTimeState(value)?.date ?? null
}

/** A Filament locale name (`pt_BR`) as a BCP 47 language tag (`pt-BR`), for `Intl`. */
export function toLanguageTag(locale: string | null | undefined): string | undefined {
    return locale ? locale.replace(/_/g, '-') : undefined
}

/**
 * Filament's first day of the week (1 for Monday … 7 for Sunday, 0 also Sunday) as a weekday index from 0 for Sunday.
 */
export function toWeekStartsOn(firstDayOfWeek: number | null | undefined): number {
    return ((firstDayOfWeek ?? 1) % 7 + 7) % 7
}
