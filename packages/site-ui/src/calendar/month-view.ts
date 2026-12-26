/**
 * The month view: whole weeks of day cells, each with its first events as chips and a "+n more" that
 * opens the day.
 */
import { el } from '../dom.js';
import { monthGrid, parseDayKey, startOfDay, type DayKey } from './dates.js';
import { createEventButton, type DrawContext } from './event-button.js';
import { eventsOnDay, type CalendarEvent } from './layout.js';
import { isSameMonth, type Shown } from './view-days.js';

const CHIPS_PER_DAY = 3;

/** The month to draw, and what every part that draws days is given. */
export interface MonthOptions extends DrawContext {
  shown: Shown;
}

/** The month holding `month.shown.day`. */
export function createMonthView(month: MonthOptions): HTMLElement {
  const weeks = monthGrid(month.shown.day, month.shown.weekStartsOn);
  const names = (weeks[0] ?? []).map((day) => el('div', { class: 'cal-month-dayname' }, month.formats.weekdayShort(day)));
  return el('div', { class: 'cal-month' },
    el('div', { class: 'cal-month-head' }, ...names),
    el('div', { class: 'cal-month-body', style: `--cal-weeks:${weeks.length}` }, ...weeks.flat().map((day) => dayCell(day, month))),
  );
}

function dayCell(day: DayKey, month: MonthOptions): HTMLElement {
  const { formats, today, openDay, timeZone, shown } = month;
  const events = eventsOnDay(month.events, day, timeZone);
  const dayStart = startOfDay(day, timeZone);
  const hidden = events.length - CHIPS_PER_DAY;
  const dayOfMonth = parseDayKey(day).day;
  return el('div', { class: 'cal-cell', 'data-day': day, 'data-today': day === today, 'data-outside': !isSameMonth(day, shown.day) },
    el('button', { type: 'button', class: 'cal-cell-num', 'aria-label': formats.longDay(day), onclick: () => openDay(day) },
      dayOfMonth === 1 ? formats.monthDay(day) : String(dayOfMonth)),
    ...events.slice(0, CHIPS_PER_DAY).map((event) => eventChip({ event, startsAt: Math.max(event.start, dayStart) }, month)),
    hidden > 0 && el('button', { type: 'button', class: 'cal-more', onclick: () => openDay(day) }, `+${hidden} more`),
  );
}

/** `startsAt`: when the event starts on the chip's day (midnight, when it began before). */
function eventChip({ event, startsAt }: { event: CalendarEvent; startsAt: number }, month: MonthOptions): HTMLElement {
  const label = [
    el('span', { class: 'cal-chip-dot', 'aria-hidden': 'true' }),
    el('span', { class: 'cal-chip-time' }, month.formats.time(startsAt)),
    el('span', { class: 'cal-chip-title' }, event.title),
  ];
  return createEventButton({ event, className: 'cal-chip', label }, month);
}
