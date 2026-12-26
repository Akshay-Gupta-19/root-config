/**
 * What the calendar has on screen, pure and headless: the days a view shows around a day, the span
 * they cover, its title, and the day that previous and next move to.
 */
import {
  addDays, addMonths, monthGrid, parseDayKey, startOfDay, startOfMonth, weekDays, type DayKey,
} from './dates.js';
import type { Formats } from './formats.js';
import type { Interval } from './slots.js';

/** The three views. */
export type CalendarView = 'day' | 'week' | 'month';

/** The views in the order the switch shows them. */
export const CALENDAR_VIEWS: readonly CalendarView[] = ['day', 'week', 'month'];

/** What is on screen: the view, its first and last day (inclusive) and the instants they span. */
export interface CalendarRange extends Interval {
  view: CalendarView;
  from: DayKey;
  to: DayKey;
}

/** A view opened on a day. */
export interface Shown {
  view: CalendarView;
  day: DayKey;
  /** The first day of the week (0 = Sunday, 1 = Monday). */
  weekStartsOn: number;
}

/** Whether two days are in the same month. */
export const isSameMonth = (a: DayKey, b: DayKey): boolean => a.slice(0, 7) === b.slice(0, 7);

/** The days on screen, in order (a month view includes the days around the month). */
export function visibleDays({ view, day, weekStartsOn }: Shown): DayKey[] {
  if (view === 'day') return [day];
  if (view === 'week') return weekDays(day, weekStartsOn);
  return monthGrid(day, weekStartsOn).flat();
}

/** The days the view is about: those on screen, without a month view's days around the month. */
export function daysInFocus(shown: Shown): DayKey[] {
  const days = visibleDays(shown);
  return shown.view === 'month' ? days.filter((day) => isSameMonth(day, shown.day)) : days;
}

/** The first and last day on screen and the instants they span in `timeZone`. */
export function rangeOf(shown: Shown, timeZone: string): CalendarRange {
  const days = visibleDays(shown);
  const from = days[0] ?? shown.day;
  const to = days.at(-1) ?? shown.day;
  return { view: shown.view, from, to, start: startOfDay(from, timeZone), end: startOfDay(addDays(to, 1), timeZone) };
}

/** The title over the view: the day, the week's first and last day, or the month. */
export function titleOf(shown: Shown, formats: Formats): string {
  if (shown.view === 'day') return formats.longDay(shown.day);
  if (shown.view === 'month') return formats.monthYear(shown.day);
  const days = visibleDays(shown);
  const first = days[0] ?? shown.day;
  const last = days.at(-1) ?? shown.day;
  return `${formats.monthDay(first)} – ${formats.monthDay(last)}, ${parseDayKey(last).year}`;
}

/** The day to open one view earlier (-1) or later (1): a month step lands on the month's first day. */
export function dayOneViewAway({ view, day }: Shown, direction: 1 | -1): DayKey {
  if (view === 'month') return addMonths(startOfMonth(day), direction);
  return addDays(day, direction * (view === 'week' ? 7 : 1));
}
