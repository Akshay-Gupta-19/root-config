/**
 * The words the calendars show: day names, titles, times and spans, for a locale and a time zone. Pure
 * (`Intl` only, no DOM). A day is formatted at noon UTC, so no time zone can move it to the day
 * beside it; an instant is shown in the calendar's own zone.
 */
import { parseDayKey, type DayKey } from './dates.js';
import type { Interval } from './slots.js';

/** Which locale (default: the browser's) and time zone the words are for. */
export interface FormatOptions {
  timeZone: string;
  locale?: string | undefined;
}

/** The formatters a calendar shares between its parts. */
export interface Formats {
  /** 'Wed' */
  weekdayShort: (day: DayKey) => string;
  /** 'June 2026' */
  monthYear: (day: DayKey) => string;
  /** '17 Jun' */
  monthDay: (day: DayKey) => string;
  /** 'Wednesday, 17 June 2026' */
  longDay: (day: DayKey) => string;
  /** The label of a whole hour (0–23) on the time grid. */
  hourLabel: (hour: number) => string;
  /** '9:00' */
  time: (ms: number) => string;
  /** '9:00 – 11:00' */
  timeSpan: (span: Interval) => string;
  /** 'Wed 17 Jun, 9:00 – 11:00' */
  dayAndTimes: (span: Interval) => string;
  /** 'Wednesday', of an instant. */
  weekdayLong: (ms: number) => string;
}

const noonUtc = (day: DayKey): Date => {
  const { year, month, day: dayOfMonth } = parseDayKey(day);
  return new Date(Date.UTC(year, month - 1, dayOfMonth, 12));
};

/** Formatters for days, whatever the time zone. */
function dayFormats(locale: string | undefined): Pick<Formats, 'weekdayShort' | 'monthYear' | 'monthDay' | 'longDay' | 'hourLabel'> {
  const formatter = (format: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(locale, { ...format, timeZone: 'UTC' });
  const ofDay = (format: Intl.DateTimeFormatOptions): ((day: DayKey) => string) => {
    const words = formatter(format);
    return (day) => words.format(noonUtc(day));
  };
  const hours = formatter({ hour: 'numeric' });
  return {
    weekdayShort: ofDay({ weekday: 'short' }),
    monthYear: ofDay({ month: 'long', year: 'numeric' }),
    monthDay: ofDay({ month: 'short', day: 'numeric' }),
    longDay: ofDay({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    hourLabel: (hour) => hours.format(new Date(Date.UTC(2000, 0, 1, hour))),
  };
}

/** Every formatter for one calendar. */
export function createFormats({ timeZone, locale }: FormatOptions): Formats {
  const ofInstant = (format: Intl.DateTimeFormatOptions): ((ms: number) => string) => {
    const words = new Intl.DateTimeFormat(locale, { ...format, timeZone });
    return (ms) => words.format(new Date(ms));
  };
  const time = ofInstant({ hour: 'numeric', minute: '2-digit' });
  const dayAndMonth = ofInstant({ weekday: 'short', day: 'numeric', month: 'short' });
  const timeSpan = ({ start, end }: Interval): string => `${time(start)} – ${time(end)}`;
  return {
    ...dayFormats(locale),
    time,
    timeSpan,
    dayAndTimes: (span) => `${dayAndMonth(span.start)}, ${timeSpan(span)}`,
    weekdayLong: ofInstant({ weekday: 'long' }),
  };
}
