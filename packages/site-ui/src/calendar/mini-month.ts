/**
 * The small month in the sidebar: today and the days on screen are marked, ‹ and › page it without
 * moving the calendar, and a day in it opens that day.
 */
import { el } from '../dom.js';
import { monthGrid, parseDayKey, type DayKey } from './dates.js';
import type { Formats } from './formats.js';
import { isSameMonth } from './view-days.js';

/** What the small month shows and does. */
export interface MiniMonthOptions {
  /** A day in the month to show. */
  month: DayKey;
  weekStartsOn: number;
  today: DayKey;
  /** The days marked as on screen. */
  selected: readonly DayKey[];
  formats: Formats;
  /** Pages one month back (-1) or on (1). */
  onPage: (direction: 1 | -1) => void;
  onPick: (day: DayKey) => void;
}

/** The small month's heading and its grid of days. */
export function createMiniMonth(options: MiniMonthOptions): HTMLElement[] {
  const { month, formats, onPage } = options;
  const pageButton = (direction: 1 | -1, label: string): HTMLElement =>
    el('button', { type: 'button', class: 'cal-icon-btn cal-icon-btn--sm', 'aria-label': label, onclick: () => onPage(direction) }, direction < 0 ? '‹' : '›');
  const heading = el('div', { class: 'cal-mini-head' },
    el('span', { class: 'cal-mini-title' }, formats.monthYear(month)),
    pageButton(-1, 'Previous month'),
    pageButton(1, 'Next month'),
  );
  return [heading, dayGrid(options)];
}

function dayGrid(options: MiniMonthOptions): HTMLElement {
  const { month, weekStartsOn, formats } = options;
  const weeks = monthGrid(month, weekStartsOn);
  const names = (weeks[0] ?? []).map((day) => el('span', { class: 'cal-mini-dayname', 'aria-hidden': 'true' }, formats.weekdayShort(day).slice(0, 2)));
  const selected = new Set(options.selected);
  return el('div', { class: 'cal-mini-grid', role: 'grid', 'aria-label': formats.monthYear(month) },
    ...names,
    ...weeks.flat().map((day) => el('button', {
      type: 'button', class: 'cal-mini-day', 'aria-label': formats.longDay(day),
      'data-today': day === options.today, 'data-outside': !isSameMonth(day, month), 'data-selected': selected.has(day),
      onclick: () => options.onPick(day),
    }, String(parseDayKey(day).day))),
  );
}
