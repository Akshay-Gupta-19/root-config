/**
 * The day and week views: a time grid with a heading per day, hour labels down the side, events as
 * blocks (side by side where they overlap), and a red "now" line on today. With `onCreate` a span
 * can be dragged out on an empty part (drag-span.ts).
 */
import { append, el } from '../dom.js';
import { parseDayKey, type DayKey } from './dates.js';
import { enableDrag } from './drag-span.js';
import { createEventButton, type DrawContext } from './event-button.js';
import { layoutDay, type DaySegment } from './layout.js';
import type { Interval } from './slots.js';

const DAY_MINUTES = 1440;
/** Under this many minutes a block has room for one line only. */
const SHORT_MINUTES = 45;

/** The days to draw, how the grid stands and moves, and what every part that draws days is given. */
export interface TimeGridOptions extends DrawContext {
  days: readonly DayKey[];
  /** The minute of the day the "now" line is on. */
  nowMinute: number;
  /** Where the grid was scrolled to, or null to open at `scrollToHour`. */
  scrollTop: number | null;
  scrollToHour: number;
  onScroll: (scrollTop: number) => void;
  snapMinutes: number;
  onCreate: ((span: Interval) => void) | undefined;
}

const percentOfDay = (minutes: number): string => `${(minutes / DAY_MINUTES) * 100}%`;

/** The time grid for `options.days`. */
export function createTimeGrid(options: TimeGridOptions): HTMLElement {
  const { days } = options;
  const head = el('div', { class: 'cal-grid-head' }, el('div', { class: 'cal-gutter-head' }), ...days.map((day) => dayHeading(day, options)));
  const body = el('div', { class: 'cal-grid-body' }, hourLabels(options), ...days.map((day) => dayColumn(day, options)));
  const scroll = el('div', { class: 'cal-scroll' }, body);
  const grid = el('div', { class: 'cal-grid', style: `--cal-days:${days.length}` }, head, scroll);
  placeNowLine(grid, options.nowMinute);
  requestAnimationFrame(() => openScroll(scroll, options));
  return grid;
}

/** Moves the "now" line inside `scope`, if today is on screen. */
export function placeNowLine(scope: ParentNode, nowMinute: number): void {
  const line = scope.querySelector<HTMLElement>('.cal-now');
  if (line) line.style.top = percentOfDay(nowMinute);
}

function openScroll(scroll: HTMLElement, { scrollTop, scrollToHour, onScroll }: TimeGridOptions): void {
  scroll.scrollTop = scrollTop ?? (scroll.scrollHeight * scrollToHour) / 24;
  scroll.addEventListener('scroll', () => onScroll(scroll.scrollTop), { passive: true });
}

function dayHeading(day: DayKey, { formats, today, openDay }: DrawContext): HTMLElement {
  return el('div', { class: 'cal-day-head', 'data-today': day === today },
    el('span', { class: 'cal-day-name' }, formats.weekdayShort(day)),
    el('button', { type: 'button', class: 'cal-day-num', 'aria-label': formats.longDay(day), onclick: () => openDay(day) }, String(parseDayKey(day).day)),
  );
}

function hourLabels({ formats }: DrawContext): HTMLElement {
  const hours = Array.from({ length: 23 }, (_, i) => i + 1); // midnight, at the very top, has no label
  return el('div', { class: 'cal-gutter', 'aria-hidden': 'true' },
    ...hours.map((hour) => el('span', { class: 'cal-hour-label', style: `top:${percentOfDay(hour * 60)}` }, formats.hourLabel(hour))));
}

function dayColumn(day: DayKey, options: TimeGridOptions): HTMLElement {
  const { timeZone, formats, events, today, snapMinutes, onCreate } = options;
  const column = el('div', { class: 'cal-col', 'data-day': day, 'data-today': day === today },
    ...layoutDay(events, day, timeZone).map((segment) => eventBlock(segment, options)));
  if (day === today) append(column, el('div', { class: 'cal-now', 'aria-hidden': 'true' }));
  if (onCreate) enableDrag(column, { day, timeZone, formats, snapMinutes, onCreate });
  return column;
}

function eventBlock({ event, top, bottom, column, columns }: DaySegment, context: DrawContext): HTMLElement {
  const label = [
    el('span', { class: 'cal-event-title' }, event.title),
    el('span', { class: 'cal-event-time' }, context.formats.timeSpan(event)),
    ...(event.subtitle ? [el('span', { class: 'cal-event-sub' }, event.subtitle)] : []),
  ];
  const block = createEventButton({ event, className: 'cal-event', label }, context);
  block.style.top = percentOfDay(top);
  block.style.height = percentOfDay(bottom - top);
  block.style.left = `${(column / columns) * 100}%`;
  block.style.width = `${100 / columns}%`;
  if (bottom - top < SHORT_MINUTES) block.classList.add('cal-event--short');
  return block;
}
